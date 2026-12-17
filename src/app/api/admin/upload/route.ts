import { NextResponse } from "next/server";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getAdminSession } from "@/lib/auth";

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

const ALLOWED_EXTS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".svg",
  ".ico",
  ".avif",
]);

const MAX_BYTES = 20 * 1024 * 1024; // 20MB

function resolveImageExtension(file: File | Blob): string | null {
  const mime = (file.type || "").toLowerCase().split(";")[0].trim();
  if (mime && ALLOWED_MIME_TO_EXT[mime]) {
    return ALLOWED_MIME_TO_EXT[mime];
  }

  // Fallback to filename extension when browser sends empty MIME or application/octet-stream
  const maybeName = "name" in file && typeof file.name === "string" ? file.name : "";
  const rawExt = path.extname(maybeName).toLowerCase();
  if (rawExt && ALLOWED_EXTS.has(rawExt)) {
    return rawExt === ".jpeg" ? ".jpg" : rawExt;
  }

  return null;
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized — please sign in again." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return NextResponse.json(
        { error: "No image file provided." },
        { status: 400 }
      );
    }

    const ext = resolveImageExtension(file);
    if (!ext) {
      return NextResponse.json(
        { error: "Only PNG, WebP, JPG, GIF, AVIF, SVG, and ICO images are supported." },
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
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    const uploadsDir = path.join(process.cwd(), "public", "uploads");

    await fs.promises.mkdir(uploadsDir, { recursive: true });
    await fs.promises.writeFile(path.join(uploadsDir, filename), bytes);

    return NextResponse.json(
      { url: `/api/uploads/${filename}`, filename },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/admin/upload]", err);
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    if (code === "EACCES" || code === "EPERM" || code === "EROFS") {
      return NextResponse.json(
        {
          error:
            "Upload directory public/uploads is not writable. Check folder ownership/permissions on the server.",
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
