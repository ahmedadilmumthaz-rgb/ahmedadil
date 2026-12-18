import { NextResponse } from "next/server";
import { getHeroState } from "@/lib/db";
import { getR2StorageStatus } from "@/lib/r2";

export const dynamic = "force-dynamic";

export function GET() {
  try {
    const state = getHeroState();
    const storage = getR2StorageStatus();
    return NextResponse.json({
      ok: true,
      status: "healthy",
      uptimeSeconds: Math.floor(process.uptime()),
      location: state.location_name,
      storage: storage.storage,
      storageBucket: storage.bucket,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { ok: false, status: "unhealthy" },
      { status: 503 }
    );
  }
}
