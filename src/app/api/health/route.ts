import { NextResponse } from "next/server";
import { getHeroState } from "@/lib/db";

export const dynamic = "force-dynamic";

export function GET() {
  try {
    const state = getHeroState();
    return NextResponse.json({
      ok: true,
      status: "healthy",
      uptimeSeconds: Math.floor(process.uptime()),
      location: state.location_name,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, status: "unhealthy" },
      { status: 503 }
    );
  }
}
