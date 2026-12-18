import { NextResponse } from "next/server";
import path from "path";
import { getAdminSession } from "@/lib/auth";
import {
  buildUploadKey,
  formatR2Error,
  isR2Configured,
  presignPut,
  publicUrl,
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

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      {
        error:
          "r2storage is not configured. Add R2_ENDPOINT, R2_PUBLIC_URL, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET to enable direct browser uploads.",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      filename?: string;
      contentType?: string;
      size?: number;
      folder?: string;
    };

    if (typeof body.size === "number" && body.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 20MB or smaller." },
        { status: 413 }
      );
    }

    const rawMime = (body.contentType || "").toLowerCase().split(";")[0].trim();
    const rawExt = path.extname(body.filename || "").toLowerCase();

    let ext: string | null = null;
    let contentType: string | null = null;

    if (rawMime && ALLOWED_MIME_TO_EXT[rawMime]) {
      ext = ALLOWED_MIME_TO_EXT[rawMime];
      contentType = EXT_TO_MIME[ext] || rawMime;
    } else if (rawExt && EXT_TO_MIME[rawExt]) {
      ext = rawExt === ".jpeg" ? ".jpg" : rawExt;
      contentType = EXT_TO_MIME[ext];
    }

    if (!ext || !contentType) {
      return NextResponse.json(
        {
          error:
            "Only PNG, WebP, JPG, GIF, AVIF, SVG, and ICO images are supported.",
        },
        { status: 400 }
      );
    }

    const key = buildUploadKey(body.folder, ext);
    const uploadUrl = await presignPut(key, contentType, 900);

    return NextResponse.json({
      key,
      uploadUrl,
      publicUrl: publicUrl(key),
      contentType,
    });
  } catch (err) {
    console.error("[api/admin/upload/presign]", err);
    return NextResponse.json({ error: formatR2Error(err) }, { status: 502 });
  }
}
