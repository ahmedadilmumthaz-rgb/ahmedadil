import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  deleteHeroAction,
  getHeroActionById,
  updateHeroAction,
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
    const updated = updateHeroAction(numericId, body);
    if (!updated) {
      return NextResponse.json({ error: "Action not found" }, { status: 404 });
    }
    return NextResponse.json({ action: updated });
  } catch {
    return NextResponse.json(
      { error: "Failed to update action" },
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
  const existing = getHeroActionById(numericId);
  const ok = deleteHeroAction(numericId);
  if (!ok) {
    return NextResponse.json(
      { error: "Cannot delete the last remaining hero action." },
      { status: 400 }
    );
  }
  if (existing) {
    const r2Key = extractR2KeyFromUrl(existing.image_url);
    if (r2Key) {
      deleteObject(r2Key).catch((err) =>
        console.error("[action:deleteObject]", err)
      );
    }
  }
  return NextResponse.json({ ok: true });
}
