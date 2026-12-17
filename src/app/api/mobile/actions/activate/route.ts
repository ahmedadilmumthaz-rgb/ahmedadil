import {
  getHeroActionBySlugOrId,
  getHeroActions,
  getHeroState,
  updateHeroState,
} from "@/lib/db";
import { resolveHeroWeather } from "@/lib/weather";
import { publishMobileEvent } from "@/lib/events";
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

export async function POST(request: Request) {
  if (!(await authorizeMobileRequest(request))) {
    return mobileJson({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      actionId?: number;
      slug?: string;
      action?: string | number;
      caption?: string;
      durationMinutes?: number | null;
      useDefaultDuration?: boolean;
    };

    const ref = body.actionId ?? body.slug ?? body.action;
    if (ref === undefined || ref === null || String(ref).trim() === "") {
      return mobileJson(
        { error: "Provide actionId or slug to activate." },
        { status: 400 }
      );
    }

    const target = getHeroActionBySlugOrId(ref);
    if (!target) {
      return mobileJson(
        {
          error: `Action '${ref}' not found.`,
          availableSlugs: getHeroActions(false).map((a) => a.slug),
        },
        { status: 404 }
      );
    }

    const currentState = getHeroState();
    let expiresAt = "";
    if (body.durationMinutes !== undefined) {
      if (body.durationMinutes !== null && Number(body.durationMinutes) > 0) {
        const mins = Math.min(1440, Math.max(1, Number(body.durationMinutes)));
        expiresAt = new Date(Date.now() + mins * 60_000).toISOString();
      }
    } else if (
      body.useDefaultDuration !== false &&
      target.default_duration_minutes &&
      target.default_duration_minutes > 0 &&
      target.id !== currentState.fallback_action_id
    ) {
      expiresAt = new Date(
        Date.now() + target.default_duration_minutes * 60_000
      ).toISOString();
    }

    const nextState = updateHeroState({
      active_action_id: target.id,
      action_expires_at: expiresAt,
      custom_caption: body.caption !== undefined ? String(body.caption) : "",
    });

    const origin = getPublicOrigin(request);
    const weather = await resolveHeroWeather(nextState);
    const activeActionPayload = {
      id: target.id,
      slug: target.slug,
      name: target.name,
      badge: target.badge,
      caption: target.caption,
      imageUrl: toAbsoluteAssetUrl(target.image_url, origin),
      accentColor: target.accent_color,
      defaultDurationMinutes: target.default_duration_minutes,
    };

    publishMobileEvent("hero.updated", {
      activeActionId: nextState.active_action_id,
      actionExpiresAt: nextState.action_expires_at || null,
      customCaption: nextState.custom_caption || "",
      activeAction: activeActionPayload,
    });

    return mobileJson({
      ok: true,
      activeAction: activeActionPayload,
      actionExpiresAt: nextState.action_expires_at || null,
      customCaption: nextState.custom_caption || "",
      effectiveCaption:
        nextState.custom_caption.trim() || target.caption,
      weather,
    });
  } catch {
    return mobileJson(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }
}
