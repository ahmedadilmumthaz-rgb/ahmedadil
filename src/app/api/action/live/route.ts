import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  getHeroActionBySlugOrId,
  getHeroActions,
  getHeroState,
  updateHeroState,
} from "@/lib/db";
import { resolveHeroWeather } from "@/lib/weather";
import { publishMobileEvent } from "@/lib/events";
import type { TimeOfDay, WeatherCondition, WeatherMode } from "@/lib/types";

export const dynamic = "force-dynamic";

function verifyToken(provided: string | null, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided.trim());
  const b = Buffer.from(expected.trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractToken(request: Request): string | null {
  const url = new URL(request.url);
  const queryToken = url.searchParams.get("token");
  if (queryToken) return queryToken;
  const headerToken = request.headers.get("x-webhook-token");
  if (headerToken) return headerToken;
  const auth = request.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return null;
}

async function applyLiveSwitch(params: {
  actionRef?: string | number | null;
  caption?: string;
  durationMinutes?: number | null;
  weatherMode?: WeatherMode;
  timeOfDay?: TimeOfDay;
  weather?: WeatherCondition;
}) {
  const currentState = getHeroState();
  let targetActionId = currentState.active_action_id;
  let resolvedAction = getHeroActionBySlugOrId(targetActionId);

  if (params.actionRef !== undefined && params.actionRef !== null && String(params.actionRef).trim() !== "") {
    const found = getHeroActionBySlugOrId(params.actionRef);
    if (!found) {
      const available = getHeroActions(false).map((a) => a.slug);
      return NextResponse.json(
        {
          error: `Unknown action '${params.actionRef}'.`,
          availableActions: available,
        },
        { status: 404 }
      );
    }
    targetActionId = found.id;
    resolvedAction = found;
  }

  let expiresAt: string | undefined = undefined;
  if (params.durationMinutes !== undefined) {
    if (params.durationMinutes === null || params.durationMinutes <= 0) {
      expiresAt = "";
    } else {
      const mins = Math.min(1440, Math.max(1, Number(params.durationMinutes)));
      expiresAt = new Date(Date.now() + mins * 60_000).toISOString();
    }
  } else if (
    params.actionRef &&
    resolvedAction?.default_duration_minutes &&
    resolvedAction.id !== currentState.fallback_action_id
  ) {
    expiresAt = new Date(
      Date.now() + resolvedAction.default_duration_minutes * 60_000
    ).toISOString();
  } else if (params.actionRef) {
    expiresAt = "";
  }

  const nextState = updateHeroState({
    active_action_id: targetActionId,
    action_expires_at: expiresAt,
    custom_caption: params.caption !== undefined ? params.caption : "",
    weather_mode: params.weatherMode,
    manual_time_of_day: params.timeOfDay,
    manual_weather: params.weather,
  });

  const weatherSnapshot = await resolveHeroWeather(nextState);
  publishMobileEvent("hero.updated", {
    activeActionId: nextState.active_action_id,
    actionExpiresAt: nextState.action_expires_at || null,
    customCaption: nextState.custom_caption || "",
    activeAction: resolvedAction
      ? {
          id: resolvedAction.id,
          slug: resolvedAction.slug,
          name: resolvedAction.name,
          badge: resolvedAction.badge,
          caption: resolvedAction.caption,
          accentColor: resolvedAction.accent_color,
        }
      : null,
  });
  return NextResponse.json({
    ok: true,
    activeAction: resolvedAction
      ? {
          id: resolvedAction.id,
          slug: resolvedAction.slug,
          name: resolvedAction.name,
          badge: resolvedAction.badge,
        }
      : null,
    caption: nextState.custom_caption || resolvedAction?.caption || "",
    expiresAt: nextState.action_expires_at || null,
    weather: weatherSnapshot,
  });
}

// 1-tap GET trigger for iOS Shortcuts / Apple Watch / Telegram quick links
// Example: GET /api/action/live?token=SECRET&action=coffee&duration=45
export async function GET(request: Request) {
  const state = getHeroState();
  const token = extractToken(request);
  if (!verifyToken(token, state.webhook_token)) {
    return NextResponse.json({ error: "Unauthorized token" }, { status: 401 });
  }

  const url = new URL(request.url);
  const actionRef = url.searchParams.get("action");
  const caption = url.searchParams.get("caption") ?? undefined;
  const durationRaw = url.searchParams.get("duration");
  const durationMinutes =
    durationRaw !== null
      ? durationRaw === "" || Number(durationRaw) <= 0
        ? null
        : Number(durationRaw)
      : undefined;

  return applyLiveSwitch({
    actionRef,
    caption,
    durationMinutes,
  });
}

// POST trigger for iOS Shortcuts JSON, Telegram bots, Strava/Zapier, or GitHub push webhooks
export async function POST(request: Request) {
  const state = getHeroState();
  const token = extractToken(request);
  if (!verifyToken(token, state.webhook_token)) {
    return NextResponse.json({ error: "Unauthorized token" }, { status: 401 });
  }

  const githubEvent = request.headers.get("x-github-event");
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  // Native GitHub Push Webhook support -> auto-switch to "coding" for 60 min
  if (githubEvent === "push") {
    const repo = (body.repository as { name?: string } | undefined)?.name;
    return applyLiveSwitch({
      actionRef: "coding",
      caption: repo ? `Pushing code to ${repo}` : "Shipping fresh commits",
      durationMinutes: 60,
    });
  }

  const durationRaw =
    body.durationMinutes !== undefined
      ? body.durationMinutes
      : body.duration_minutes;

  return applyLiveSwitch({
    actionRef:
      (body.action as string | number | undefined) ??
      (body.slug as string | undefined) ??
      (body.actionId as number | undefined),
    caption: typeof body.caption === "string" ? body.caption : undefined,
    durationMinutes:
      durationRaw !== undefined
        ? durationRaw === null || Number(durationRaw) <= 0
          ? null
          : Number(durationRaw)
        : undefined,
    weatherMode: body.weatherMode as WeatherMode | undefined,
    timeOfDay: body.timeOfDay as TimeOfDay | undefined,
    weather: body.weather as WeatherCondition | undefined,
  });
}
