import type { HeroState, WeatherSnapshot } from "./types";
import {
  buildOpenMeteoUrl,
  classifyTimeOfDay,
  CONDITION_LABELS,
  getClockForTimezone,
  parseOpenMeteoResponse,
  TIME_LABELS,
} from "./weather-client";

interface CachedWeather {
  key: string;
  expiresAt: number;
  snapshot: WeatherSnapshot;
}

let cache: CachedWeather | null = null;
const CACHE_TTL_MS = 1000 * 60 * 5; // 5 minutes for fresher hyper-local weather

export function clearWeatherCache() {
  cache = null;
}

export function buildManualWeather(heroState: HeroState): WeatherSnapshot {
  const clock = getClockForTimezone("Indian/Maldives");
  const currentMinutes = clock.hour * 60 + clock.minute;
  const rawTime = heroState.manual_time_of_day;
  const timeOfDay =
    !rawTime || rawTime === "auto"
      ? classifyTimeOfDay(currentMinutes)
      : rawTime;
  const condition = heroState.manual_weather || "clear";
  const temp = condition === "storm" ? 26 : condition === "rain" ? 27 : 29;
  return {
    source: "manual",
    location: heroState.location_name || "Nellaidhoo, Maldives",
    latitude: heroState.latitude || 6.7151,
    longitude: heroState.longitude || 72.9468,
    timezone: "Indian/Maldives",
    temperatureC: temp,
    feelsLikeC: temp + 2,
    humidity: condition === "rain" || condition === "storm" ? 88 : 74,
    precipitationMm: condition === "storm" ? 8.4 : condition === "rain" ? 2.6 : 0,
    weatherCode:
      condition === "storm"
        ? 95
        : condition === "rain"
          ? 63
          : condition === "cloudy"
            ? 2
            : 0,
    condition,
    conditionLabel: CONDITION_LABELS[condition],
    timeOfDay,
    timeLabel: TIME_LABELS[timeOfDay],
    localTime: clock.formatted,
    cloudCover:
      condition === "clear" ? 12 : condition === "cloudy" ? 65 : 92,
    windKmh: condition === "storm" ? 34 : condition === "rain" ? 21 : 13,
    sunrise: "06:05",
    sunset: "18:10",
    fetchedAt: new Date().toISOString(),
  };
}

export async function resolveHeroWeather(
  heroState: HeroState
): Promise<WeatherSnapshot> {
  if (heroState.weather_mode === "manual") {
    return buildManualWeather(heroState);
  }

  const lat = Number.isFinite(heroState.latitude) ? heroState.latitude : 6.7151;
  const lon = Number.isFinite(heroState.longitude) ? heroState.longitude : 72.9468;
  const location = heroState.location_name || "Nellaidhoo, Maldives";
  const cacheKey = `${lat.toFixed(4)},${lon.toFixed(4)}`;

  if (cache && cache.key === cacheKey && Date.now() < cache.expiresAt) {
    const clock = getClockForTimezone(cache.snapshot.timezone);
    return { ...cache.snapshot, location, localTime: clock.formatted };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(buildOpenMeteoUrl(lat, lon), {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`Weather API HTTP ${res.status}`);
    const data = await res.json();
    const snapshot = parseOpenMeteoResponse(data, lat, lon, location);

    cache = {
      key: cacheKey,
      expiresAt: Date.now() + CACHE_TTL_MS,
      snapshot,
    };

    return snapshot;
  } catch {
    const clock = getClockForTimezone("Indian/Maldives");
    const currentMinutes = clock.hour * 60 + clock.minute;
    const timeOfDay = classifyTimeOfDay(currentMinutes);
    return {
      source: "fallback",
      location,
      latitude: lat,
      longitude: lon,
      timezone: "Indian/Maldives",
      temperatureC: 29,
      feelsLikeC: 32,
      humidity: 78,
      precipitationMm: 0,
      weatherCode: 1,
      condition: "clear",
      conditionLabel: CONDITION_LABELS.clear,
      timeOfDay,
      timeLabel: TIME_LABELS[timeOfDay],
      localTime: clock.formatted,
      cloudCover: 18,
      windKmh: 14,
      sunrise: "06:05",
      sunset: "18:10",
      fetchedAt: new Date().toISOString(),
    };
  }
}
