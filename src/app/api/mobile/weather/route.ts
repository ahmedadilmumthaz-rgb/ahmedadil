import { getHeroState, updateHeroState } from "@/lib/db";
import { clearWeatherCache, resolveHeroWeather } from "@/lib/weather";
import { resolveBackdropSrc } from "@/lib/backdrops";
import { publishMobileEvent } from "@/lib/events";
import {
  authorizeMobileRequest,
  getPublicOrigin,
  mobileJson,
  mobileOptionsResponse,
  toAbsoluteAssetUrl,
} from "@/lib/mobile-auth";
import type {
  ManualTimeOfDay,
  WeatherCondition,
  WeatherMode,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_CONDITIONS = new Set<WeatherCondition>([
  "clear",
  "cloudy",
  "rain",
  "storm",
]);

const VALID_TIMES = new Set<ManualTimeOfDay>([
  "auto",
  "dawn",
  "day",
  "sunset",
  "night",
]);

export function OPTIONS() {
  return mobileOptionsResponse();
}

export async function GET(request: Request) {
  if (!(await authorizeMobileRequest(request))) {
    return mobileJson({ error: "Unauthorized" }, { status: 401 });
  }

  const origin = getPublicOrigin(request);
  const state = getHeroState();
  const weather = await resolveHeroWeather(state);
  const backdropPath = resolveBackdropSrc(weather.timeOfDay, weather.condition);

  return mobileJson({
    ok: true,
    hero: {
      weatherMode: state.weather_mode,
      manualWeather: state.manual_weather,
      manualTimeOfDay: state.manual_time_of_day || "auto",
      weatherExpiresAt: state.weather_expires_at || null,
      backdropUrl: toAbsoluteAssetUrl(backdropPath, origin),
    },
    weather,
  });
}

async function handleWeatherUpdate(request: Request) {
  if (!(await authorizeMobileRequest(request))) {
    return mobileJson({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      mode?: WeatherMode;
      condition?: WeatherCondition | "auto";
      timeOfDay?: ManualTimeOfDay;
      durationMinutes?: number | null;
    };

    const current = getHeroState();

    // Convenience: passing condition: "auto" or mode: "auto" reverts to live Open-Meteo weather
    if (body.mode === "auto" || body.condition === "auto") {
      const next = updateHeroState({
        weather_mode: "auto",
        weather_expires_at: "",
      });
      clearWeatherCache();
      const weather = await resolveHeroWeather(next);
      const backdropPath = resolveBackdropSrc(
        weather.timeOfDay,
        weather.condition
      );
      const origin = getPublicOrigin(request);

      publishMobileEvent("hero.updated", {
        weatherMode: next.weather_mode,
        manualWeather: next.manual_weather,
        manualTimeOfDay: next.manual_time_of_day,
        weatherExpiresAt: null,
        weather,
      });

      return mobileJson({
        ok: true,
        hero: {
          weatherMode: next.weather_mode,
          manualWeather: next.manual_weather,
          manualTimeOfDay: next.manual_time_of_day || "auto",
          weatherExpiresAt: null,
          backdropUrl: toAbsoluteAssetUrl(backdropPath, origin),
        },
        weather,
      });
    }

    // Validate optional condition & timeOfDay
    let nextCondition: WeatherCondition | undefined;
    if (body.condition !== undefined) {
      if (!VALID_CONDITIONS.has(body.condition)) {
        return mobileJson(
          { error: "Invalid weather condition. Use clear, cloudy, rain, storm, or auto." },
          { status: 400 }
        );
      }
      nextCondition = body.condition;
    }

    let nextTimeOfDay: ManualTimeOfDay | undefined;
    if (body.timeOfDay !== undefined) {
      if (!VALID_TIMES.has(body.timeOfDay)) {
        return mobileJson(
          { error: "Invalid timeOfDay. Use auto, dawn, day, sunset, or night." },
          { status: 400 }
        );
      }
      nextTimeOfDay = body.timeOfDay;
    } else if (current.weather_mode === "auto" && nextCondition) {
      // When overriding only weather from live auto mode, default to real Maldives sun clock
      nextTimeOfDay = "auto";
    }

    // Optional auto-revert duration for manual weather override
    let nextExpiresAt: string | undefined;
    if (body.durationMinutes !== undefined) {
      if (body.durationMinutes === null || Number(body.durationMinutes) <= 0) {
        nextExpiresAt = "";
      } else {
        const mins = Math.min(1440, Math.max(5, Math.round(Number(body.durationMinutes))));
        nextExpiresAt = new Date(Date.now() + mins * 60_000).toISOString();
      }
    }

    const nextMode: WeatherMode =
      body.mode === "manual" || nextCondition !== undefined || nextTimeOfDay !== undefined
        ? "manual"
        : current.weather_mode;

    const next = updateHeroState({
      weather_mode: nextMode,
      manual_weather: nextCondition,
      manual_time_of_day: nextTimeOfDay,
      weather_expires_at: nextExpiresAt,
    });

    clearWeatherCache();
    const weather = await resolveHeroWeather(next);
    const backdropPath = resolveBackdropSrc(weather.timeOfDay, weather.condition);
    const origin = getPublicOrigin(request);

    publishMobileEvent("hero.updated", {
      weatherMode: next.weather_mode,
      manualWeather: next.manual_weather,
      manualTimeOfDay: next.manual_time_of_day,
      weatherExpiresAt: next.weather_expires_at || null,
      weather,
    });

    return mobileJson({
      ok: true,
      hero: {
        weatherMode: next.weather_mode,
        manualWeather: next.manual_weather,
        manualTimeOfDay: next.manual_time_of_day || "auto",
        weatherExpiresAt: next.weather_expires_at || null,
        backdropUrl: toAbsoluteAssetUrl(backdropPath, origin),
      },
      weather,
    });
  } catch {
    return mobileJson(
      { error: "Failed to update weather override." },
      { status: 400 }
    );
  }
}

export async function POST(request: Request) {
  return handleWeatherUpdate(request);
}

export async function PATCH(request: Request) {
  return handleWeatherUpdate(request);
}
