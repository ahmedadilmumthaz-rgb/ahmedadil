import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  getHeroActionById,
  getHeroActions,
  getHeroState,
  updateHeroState,
} from "@/lib/db";
import { resolveHeroWeather, clearWeatherCache } from "@/lib/weather";
import { geocodeLocation } from "@/lib/locations";
import { publishMobileEvent } from "@/lib/events";
import type {
  ManualTimeOfDay,
  WeatherCondition,
  WeatherMode,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const heroState = getHeroState();
  const actions = getHeroActions(true);
  const weather = await resolveHeroWeather(heroState);
  return NextResponse.json({ heroState, actions, weather });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      active_action_id?: number;
      fallback_action_id?: number | null;
      action_expires_at?: string;
      duration_minutes?: number | null;
      apply_default_duration?: boolean;
      custom_caption?: string;
      weather_mode?: WeatherMode;
      manual_time_of_day?: ManualTimeOfDay;
      manual_weather?: WeatherCondition;
      weather_expires_at?: string;
      location_name?: string;
      latitude?: number;
      longitude?: number;
      allow_visitor_preview?: number | boolean;
      enquiry_webhook_url?: string;
    };

    let computedExpiresAt: string | undefined = body.action_expires_at;

    if (body.duration_minutes !== undefined) {
      if (body.duration_minutes === null || Number(body.duration_minutes) <= 0) {
        computedExpiresAt = "";
      } else {
        const mins = Math.min(1440, Math.max(1, Number(body.duration_minutes)));
        computedExpiresAt = new Date(Date.now() + mins * 60_000).toISOString();
      }
    } else if (
      body.apply_default_duration &&
      body.active_action_id !== undefined
    ) {
      const targetAction = getHeroActionById(Number(body.active_action_id));
      const currentState = getHeroState();
      if (
        targetAction?.default_duration_minutes &&
        targetAction.default_duration_minutes > 0 &&
        targetAction.id !== currentState.fallback_action_id
      ) {
        computedExpiresAt = new Date(
          Date.now() + targetAction.default_duration_minutes * 60_000
        ).toISOString();
      } else {
        computedExpiresAt = "";
      }
    }

    let resolvedLat =
      body.latitude !== undefined && Number.isFinite(Number(body.latitude))
        ? Number(Number(body.latitude).toFixed(4))
        : undefined;
    let resolvedLon =
      body.longitude !== undefined && Number.isFinite(Number(body.longitude))
        ? Number(Number(body.longitude).toFixed(4))
        : undefined;

    // Auto-geocode when location_name changes without explicit new coordinates
    if (body.location_name !== undefined && resolvedLat === undefined && resolvedLon === undefined) {
      const currentState = getHeroState();
      if (body.location_name.trim() !== currentState.location_name.trim()) {
        const geocoded = await geocodeLocation(body.location_name);
        if (geocoded) {
          resolvedLat = geocoded.latitude;
          resolvedLon = geocoded.longitude;
        }
      }
    }

    const next = updateHeroState({
      active_action_id:
        body.active_action_id !== undefined
          ? Number(body.active_action_id)
          : undefined,
      fallback_action_id:
        body.fallback_action_id !== undefined
          ? body.fallback_action_id === null
            ? null
            : Number(body.fallback_action_id)
          : undefined,
      action_expires_at: computedExpiresAt,
      custom_caption:
        body.custom_caption !== undefined
          ? String(body.custom_caption)
          : undefined,
      weather_mode: body.weather_mode,
      manual_time_of_day: body.manual_time_of_day,
      manual_weather: body.manual_weather,
      weather_expires_at:
        body.weather_mode === "auto"
          ? ""
          : body.weather_expires_at,
      location_name: body.location_name,
      latitude: resolvedLat,
      longitude: resolvedLon,
      allow_visitor_preview:
        body.allow_visitor_preview !== undefined
          ? body.allow_visitor_preview
            ? 1
            : 0
          : undefined,
      enquiry_webhook_url:
        body.enquiry_webhook_url !== undefined
          ? String(body.enquiry_webhook_url).trim()
          : undefined,
    });

    clearWeatherCache();
    const weather = await resolveHeroWeather(next);
    const activeAction = getHeroActionById(next.active_action_id);
    publishMobileEvent("hero.updated", {
      activeActionId: next.active_action_id,
      actionExpiresAt: next.action_expires_at || null,
      customCaption: next.custom_caption || "",
      activeAction: activeAction
        ? {
            id: activeAction.id,
            slug: activeAction.slug,
            name: activeAction.name,
            badge: activeAction.badge,
            caption: activeAction.caption,
            accentColor: activeAction.accent_color,
          }
        : null,
    });
    return NextResponse.json({ heroState: next, weather });
  } catch {
    return NextResponse.json(
      { error: "Failed to update hero state" },
      { status: 400 }
    );
  }
}
