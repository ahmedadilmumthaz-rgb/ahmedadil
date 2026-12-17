import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { createHeroAction, getHeroActions } from "@/lib/db";

export const dynamic = "force-dynamic";

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || `action-${Date.now()}`
  );
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ actions: getHeroActions(true) });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      slug?: string;
      name?: string;
      badge?: string;
      caption?: string;
      description?: string;
      image_url?: string;
      image_position?: string;
      offset_x?: number;
      offset_y?: number;
      scale?: number;
      default_duration_minutes?: number | null;
      accent_color?: string;
      icon?: string;
      sort_order?: number;
    };

    if (!body.name?.trim() || !body.image_url?.trim()) {
      return NextResponse.json(
        { error: "Action name and image are required." },
        { status: 400 }
      );
    }

    const duration =
      body.default_duration_minutes !== undefined &&
      body.default_duration_minutes !== null &&
      Number(body.default_duration_minutes) > 0
        ? Math.round(Number(body.default_duration_minutes))
        : null;

    const action = createHeroAction({
      slug: slugify(body.slug?.trim() || body.name),
      name: body.name.trim(),
      badge: (body.badge || body.name).trim().slice(0, 16),
      caption: (body.caption || body.name).trim(),
      description: (body.description || "").trim(),
      image_url: body.image_url.trim(),
      image_position: body.image_position?.trim() || "bottom center",
      offset_x: Number(body.offset_x) || 0,
      offset_y: Number(body.offset_y) || 0,
      scale: Number(body.scale) || 1.0,
      default_duration_minutes: duration,
      accent_color: body.accent_color?.trim() || "#f0b744",
      icon: body.icon?.trim() || "sparkles",
      sort_order: body.sort_order,
    });

    return NextResponse.json({ action }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes("UNIQUE")
        ? "An action with that slug already exists."
        : "Failed to create action.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
