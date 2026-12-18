import { NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getAdminSession } from "@/lib/auth";
import {
  buildUploadKey,
  formatR2Error,
  isR2Configured,
  publicUrl,
  uploadObject,
} from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/x-icon": ".ico",
  "image/vnd.microsoft.icon": ".ico",
  "image/avif": ".avif",
};

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".avif": "image/avif",
};

const MAX_BYTES = 20 * 1024 * 1024; // 20MB

function resolveImageMeta(
  file: File | Blob
): { ext: string; contentType: string } | null {
  const mime = (file.type || "").toLowerCase().split(";")[0].trim();
  if (mime && ALLOWED_MIME_TO_EXT[mime]) {
    const ext = ALLOWED_MIME_TO_EXT[mime];
    return { ext, contentType: EXT_TO_MIME[ext] || mime };
  }

  // Fallback to filename extension when browser sends empty MIME or application/octet-stream
  const maybeName =
    "name" in file && typeof file.name === "string" ? file.name : "";
  const rawExt = path.extname(maybeName).toLowerCase();
  if (rawExt && EXT_TO_MIME[rawExt]) {
    const ext = rawExt === ".jpeg" ? ".jpg" : rawExt;
    return { ext, contentType: EXT_TO_MIME[ext] };
  }

  return null;
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized — please sign in again." },
      { status: 401 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const folderRaw = formData.get("folder");
    const folder = typeof folderRaw === "string" ? folderRaw.trim() : undefined;

    if (
      !file ||
      typeof file === "string" ||
      typeof file.arrayBuffer !== "function"
    ) {
      return NextResponse.json(
        { error: "No image file provided." },
        { status: 400 }
      );
    }

    const meta = resolveImageMeta(file);
    if (!meta) {
      return NextResponse.json(
        {
          error:
            "Only PNG, WebP, JPG, GIF, AVIF, SVG, and ICO images are supported.",
        },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "The selected image file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 20MB or smaller." },
        { status: 413 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());

    // Primary storage: hosted r2storage (S3/R2-compatible) when R2_* env vars are set
    if (isR2Configured()) {
      try {
        const key = buildUploadKey(folder, meta.ext);
        await uploadObject(key, bytes, meta.contentType);
        return NextResponse.json(
          {
            url: publicUrl(key),
            key,
            storage: "r2",
          },
          { status: 201 }
        );
      } catch (r2Err) {
        console.error("[api/admin/upload:r2]", r2Err);
        return NextResponse.json(
          { error: formatR2Error(r2Err) },
          { status: 502 }
        );
      }
    }

    // Fallback storage: local public/uploads served dynamically via /api/uploads/:filename
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${meta.ext}`;
    const uploadsDir = path.join(process.cwd(), "public", "uploads");

    await fs.promises.mkdir(uploadsDir, { recursive: true });
    await fs.promises.writeFile(path.join(uploadsDir, filename), bytes);

    return NextResponse.json(
      {
        url: `/api/uploads/${filename}`,
        filename,
        storage: "local",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/admin/upload]", err);
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    if (code === "EACCES" || code === "EPERM" || code === "EROFS") {
      return NextResponse.json(
        {
          error:
            "Upload directory public/uploads is not writable. Check folder ownership/permissions or configure r2storage.",
        },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Failed to upload image. Please check server logs and try again." },
      { status: 500 }
    );
  }
}
