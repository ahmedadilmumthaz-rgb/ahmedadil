import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  deleteGalleryItem,
  getGalleryItemById,
  updateGalleryItem,
} from "@/lib/db";
import { deleteObject, extractR2KeyFromUrl } from "@/lib/r2";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const updated = updateGalleryItem(numericId, {
      ...body,
      featured:
        body.featured === undefined ? undefined : body.featured ? 1 : 0,
      published:
        body.published === undefined ? undefined : body.published ? 1 : 0,
    });
    if (!updated) {
      return NextResponse.json(
        { error: "Gallery item not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ item: updated });
  } catch {
    return NextResponse.json(
      { error: "Failed to update gallery item" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const existing = getGalleryItemById(numericId);
  const ok = deleteGalleryItem(numericId);
  if (!ok) {
    return NextResponse.json(
      { error: "Gallery item not found" },
      { status: 404 }
    );
  }
  const r2Key = existing ? extractR2KeyFromUrl(existing.image_url) : null;
  if (r2Key) {
    deleteObject(r2Key).catch((err) =>
      console.error("[gallery:deleteObject]", err)
    );
  }
  return NextResponse.json({ ok: true });
}
