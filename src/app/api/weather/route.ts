import { NextResponse } from "next/server";
import { getHeroState } from "@/lib/db";
import { resolveHeroWeather } from "@/lib/weather";

export const dynamic = "force-dynamic";

export async function GET() {
  const heroState = getHeroState();
  const weather = await resolveHeroWeather(heroState);
  return NextResponse.json(weather);
}
