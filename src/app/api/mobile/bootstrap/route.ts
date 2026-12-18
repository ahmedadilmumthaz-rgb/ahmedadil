import {
  getEnquiries,
  getHeroActions,
  getHeroState,
  getSiteSettings,
} from "@/lib/db";
import { resolveHeroWeather } from "@/lib/weather";
import { resolveBackdropSrc } from "@/lib/backdrops";
import {
  authorizeMobileRequest,
  getPublicOrigin,
  mobileJson,
  mobileOptionsResponse,
  toAbsoluteAssetUrl,
} from "@/lib/mobile-auth";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return mobileOptionsResponse();
}

export async function GET(request: Request) {
  if (!(await authorizeMobileRequest(request))) {
    return mobileJson({ error: "Unauthorized" }, { status: 401 });
  }

  const origin = getPublicOrigin(request);
  const state = getHeroState();
  const settings = getSiteSettings();
  const actions = getHeroActions(false);
  const weather = await resolveHeroWeather(state);
  const enquiries = getEnquiries();
  const unreadCount = enquiries.filter((e) => e.status === "new").length;
  const backdropPath = resolveBackdropSrc(weather.timeOfDay, weather.condition);

  const formattedActions = actions.map((a) => ({
    id: a.id,
    slug: a.slug,
    name: a.name,
    badge: a.badge,
    caption: a.caption,
    description: a.description,
    imageUrl: toAbsoluteAssetUrl(a.image_url, origin),
    imagePath: a.image_url,
    accentColor: a.accent_color,
    defaultDurationMinutes: a.default_duration_minutes,
    isLive: a.id === state.active_action_id,
    isFallback: a.id === state.fallback_action_id,
  }));

  const activeAction =
    formattedActions.find((a) => a.isLive) ?? formattedActions[0] ?? null;

  return mobileJson({
    serverTime: new Date().toISOString(),
    hero: {
      activeActionId: state.active_action_id,
      fallbackActionId: state.fallback_action_id,
      actionExpiresAt: state.action_expires_at || null,
      customCaption: state.custom_caption || "",
      effectiveCaption:
        state.custom_caption.trim() || activeAction?.caption || "",
      weatherMode: state.weather_mode,
      manualWeather: state.manual_weather,
      manualTimeOfDay: state.manual_time_of_day || "auto",
      weatherExpiresAt: state.weather_expires_at || null,
      locationName: state.location_name,
      latitude: state.latitude,
      longitude: state.longitude,
      backdropUrl: toAbsoluteAssetUrl(backdropPath, origin),
      brandLogoUrl: settings.brand_logo_url
        ? toAbsoluteAssetUrl(settings.brand_logo_url, origin)
        : null,
      activeAction,
    },
    weather,
    actions: formattedActions,
    enquiriesSummary: {
      total: enquiries.length,
      unreadCount,
      recent: enquiries.slice(0, 10),
    },
  });
}
