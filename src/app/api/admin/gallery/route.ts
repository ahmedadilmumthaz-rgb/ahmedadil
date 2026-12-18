import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { createGalleryItem, getGalleryItems } from "@/lib/db";
import type { GalleryAspect } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ items: getGalleryItems({ includeDrafts: true }) });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      caption?: string;
      category?: string;
      image_url?: string;
      aspect?: GalleryAspect;
      featured?: boolean | number;
      sort_order?: number;
      published?: boolean | number;
    };

    if (!body.title?.trim() || !body.image_url?.trim()) {
      return NextResponse.json(
        { error: "Title and image are required." },
        { status: 400 }
      );
    }

    const item = createGalleryItem({
      title: body.title.trim(),
      caption: body.caption?.trim() || "",
      category: body.category?.trim() || "Creative",
      image_url: body.image_url.trim(),
      aspect: body.aspect || "landscape",
      featured: body.featured === false || body.featured === 0 ? 0 : 1,
      sort_order: body.sort_order,
      published: body.published === false || body.published === 0 ? 0 : 1,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to add gallery image." },
      { status: 400 }
    );
  }
}
