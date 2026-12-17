import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { createProject, getProjects } from "@/lib/db";

export const dynamic = "force-dynamic";

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || `project-${Date.now()}`
  );
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ projects: getProjects(true) });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as {
      slug?: string;
      title?: string;
      category?: string;
      year?: string;
      caption?: string;
      description?: string;
      case_study?: string;
      client?: string;
      role?: string;
      tags?: string[] | string;
      image_url?: string;
      live_url?: string;
      repo_url?: string;
      sort_order?: number;
      published?: number | boolean;
    };

    if (!body.title?.trim() || !body.image_url?.trim()) {
      return NextResponse.json(
        { error: "Project title and cover image are required." },
        { status: 400 }
      );
    }

    const tags = Array.isArray(body.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof body.tags === "string"
        ? body.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [];

    const project = createProject({
      slug: slugify(body.slug?.trim() || body.title),
      title: body.title.trim(),
      category: (body.category || "Digital · 2026").trim(),
      year: (body.year || String(new Date().getFullYear())).trim(),
      caption: (body.caption || "").trim(),
      description: (body.description || "").trim(),
      case_study: (body.case_study || "").trim(),
      client: (body.client || "").trim(),
      role: (body.role || "").trim(),
      tags,
      image_url: body.image_url.trim(),
      live_url: (body.live_url || "").trim(),
      repo_url: (body.repo_url || "").trim(),
      sort_order: body.sort_order,
      published: body.published === false || body.published === 0 ? 0 : 1,
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes("UNIQUE")
        ? "A project with that slug already exists."
        : "Failed to create project.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
