import { getHeroActions, getHeroState } from "@/lib/db";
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
  const actions = getHeroActions(false).map((a) => ({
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

  return mobileJson({
    activeActionId: state.active_action_id,
    fallbackActionId: state.fallback_action_id,
    actionExpiresAt: state.action_expires_at || null,
    customCaption: state.custom_caption || "",
    actions,
  });
}
