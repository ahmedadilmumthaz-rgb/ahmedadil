import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { deleteProject, getProjectById, updateProject } from "@/lib/db";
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
    if (typeof body.tags === "string") {
      body.tags = body.tags
        .split(",")
        .map((t: string) => t.trim())
        .filter(Boolean);
    }
    if (typeof body.published === "boolean") {
      body.published = body.published ? 1 : 0;
    }
    const updated = updateProject(numericId, body);
    if (!updated) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project: updated });
  } catch {
    return NextResponse.json(
      { error: "Failed to update project" },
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
  const existing = getProjectById(numericId);
  const ok = deleteProject(numericId);
  if (ok && existing) {
    const r2Key = extractR2KeyFromUrl(existing.image_url);
    if (r2Key) {
      deleteObject(r2Key).catch((err) =>
        console.error("[project:deleteObject]", err)
      );
    }
  }
  return NextResponse.json({ ok });
}
