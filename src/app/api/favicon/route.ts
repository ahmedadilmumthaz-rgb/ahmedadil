import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

export async function GET() {
  const settings = getSiteSettings();
  const logoUrl = (settings.brand_logo_url || "").trim();

  // If hosted on r2storage / external CDN URL, redirect to the public logo asset
  if (/^https?:\/\//i.test(logoUrl)) {
    return NextResponse.redirect(logoUrl, 307);
  }

  // If uploaded locally under /api/uploads/, /uploads/, or /images/, stream the exact file
  if (logoUrl.startsWith("/")) {
    const normalizedUrl = logoUrl.startsWith("/api/uploads/")
      ? `/uploads/${path.basename(logoUrl)}`
      : logoUrl;
    const safeRel = path
      .normalize(normalizedUrl)
      .replace(/^(\.\.(\/|\\|$))+/, "");
    const absPath = path.join(process.cwd(), "public", safeRel);
    if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
      const ext = path.extname(absPath).toLowerCase();
      const mime = MIME_BY_EXT[ext] || "image/png";
      const fileBuf = fs.readFileSync(absPath);
      return new NextResponse(fileBuf, {
        headers: {
          "Content-Type": mime,
          "Cache-Control": "public, max-age=60, must-revalidate",
        },
      });
    }
  }

  // Fallback bespoke monogram SVG favicon when no custom logo is uploaded yet
  const mark = (settings.brand_mark || "A").slice(0, 2).replace(/[<>&"']/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <circle cx="32" cy="32" r="30" fill="#081329" stroke="#f0b744" stroke-width="2.5"/>
    <text x="32" y="42" text-anchor="middle" font-family="Georgia, serif" font-size="32" fill="#ffda8a">${mark}</text>
  </svg>`;

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=60, must-revalidate",
    },
  });
}
