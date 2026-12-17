import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { geocodeLocation } from "@/lib/locations";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim();
  if (!q) {
    return NextResponse.json(
      { error: "Please provide a location name to search." },
      { status: 400 }
    );
  }
  const place = await geocodeLocation(q);
  if (!place) {
    return NextResponse.json(
      { error: `Could not find coordinates for "${q}". You can enter Latitude & Longitude manually or use GPS.` },
      { status: 404 }
    );
  }
  return NextResponse.json({ place });
}
