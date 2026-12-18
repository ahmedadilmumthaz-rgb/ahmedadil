import { NextResponse } from "next/server";
import {
  getGalleryItems,
  getHeroActions,
  getHeroState,
  getProjects,
  getSiteSettings,
} from "@/lib/db";
import { resolveHeroWeather } from "@/lib/weather";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = getSiteSettings();
  const rawHeroState = getHeroState();
  const { webhook_token: _secret, ...publicHeroState } = rawHeroState;
  void _secret;
  const actions = getHeroActions(false);
  const activeAction =
    actions.find((a) => a.id === rawHeroState.active_action_id) ?? actions[0];
  const projects = getProjects(false);
  const gallery = getGalleryItems({ includeDrafts: false });
  const weather = await resolveHeroWeather(rawHeroState);

  return NextResponse.json({
    settings,
    heroState: { ...publicHeroState, webhook_token: "" },
    actions,
    activeAction,
    projects,
    gallery,
    weather,
  });
}
