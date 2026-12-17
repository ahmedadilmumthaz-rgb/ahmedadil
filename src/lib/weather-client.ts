import type {
  TimeOfDay,
  WeatherCondition,
  WeatherSnapshot,
} from "./types";

export const TIME_LABELS: Record<TimeOfDay, string> = {
  dawn: "Dawn",
  day: "Daylight",
  sunset: "Golden Hour",
  night: "Night",
};

export const CONDITION_LABELS: Record<WeatherCondition, string> = {
  clear: "Clear Skies",
  cloudy: "Partly Cloudy",
  rain: "Tropical Rain",
  storm: "Ocean Storm",
};

export function classifyWmoCode(code: number): WeatherCondition {
  if (code >= 95) return "storm";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return "rain";
  }
  if (code === 2 || code === 3 || code === 45 || code === 48) {
    return "cloudy";
  }
  return "clear";
}

export function describeWmoCode(code: number): string {
  if (code === 0) return "Clear Skies";
  if (code === 1) return "Mostly Clear";
  if (code === 2) return "Partly Cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Misty";
  if (code >= 51 && code <= 57) return "Light Drizzle";
  if (code >= 61 && code <= 65) return "Rain";
  if (code >= 80 && code <= 82) return "Rain Showers";
  if (code >= 95) return "Thunderstorm";
  return CONDITION_LABELS[classifyWmoCode(code)];
}

export function getClockForTimezone(timezone: string): {
  hour: number;
  minute: number;
  formatted: string;
} {
  const now = new Date();
  let tz = timezone || "Indian/Maldives";
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const hhmm = formatter.format(now);
    const [hStr, mStr] = hhmm.split(":");
    const tzShort =
      tz === "Indian/Maldives"
        ? "MVT"
        : new Intl.DateTimeFormat("en-US", {
            timeZone: tz,
            timeZoneName: "short",
          })
            .formatToParts(now)
            .find((p) => p.type === "timeZoneName")?.value || "";
    return {
      hour: Number(hStr) || 0,
      minute: Number(mStr) || 0,
      formatted: tzShort ? `${hhmm} ${tzShort}` : hhmm,
    };
  } catch {
    tz = "Indian/Maldives";
    const hhmm = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    const [hStr, mStr] = hhmm.split(":");
    return {
      hour: Number(hStr) || 0,
      minute: Number(mStr) || 0,
      formatted: `${hhmm} MVT`,
    };
  }
}

function parseIsoMinutes(iso: string | undefined, fallbackMinutes: number): number {
  if (!iso) return fallbackMinutes;
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) return fallbackMinutes;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function classifyTimeOfDay(
  currentMinutes: number,
  sunriseMinutes = 6 * 60 + 5,
  sunsetMinutes = 18 * 60 + 10
): TimeOfDay {
  if (
    currentMinutes >= sunriseMinutes - 35 &&
    currentMinutes <= sunriseMinutes + 50
  ) {
    return "dawn";
  }
  if (
    currentMinutes > sunriseMinutes + 50 &&
    currentMinutes < sunsetMinutes - 50
  ) {
    return "day";
  }
  if (
    currentMinutes >= sunsetMinutes - 50 &&
    currentMinutes <= sunsetMinutes + 35
  ) {
    return "sunset";
  }
  return "night";
}

interface OpenMeteoResponse {
  timezone?: string;
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    weather_code?: number;
    cloud_cover?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    sunrise?: string[];
    sunset?: string[];
  };
}

export function buildOpenMeteoUrl(lat: number, lon: number): string {
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m` +
    `&daily=sunrise,sunset&timezone=auto&forecast_days=1`
  );
}

export function parseOpenMeteoResponse(
  data: OpenMeteoResponse,
  lat: number,
  lon: number,
  location: string
): WeatherSnapshot {
  const timezone = data.timezone || "Indian/Maldives";
  const clock = getClockForTimezone(timezone);
  const currentMinutes = clock.hour * 60 + clock.minute;

  const temp = Math.round(data.current?.temperature_2m ?? 29);
  const feelsLikeC = Math.round(data.current?.apparent_temperature ?? temp);
  const humidity = Math.round(data.current?.relative_humidity_2m ?? 76);
  const precipitationMm = Number((data.current?.precipitation ?? 0).toFixed(1));
  const code = data.current?.weather_code ?? 0;
  const cloudCover = Math.round(data.current?.cloud_cover ?? 20);
  const windKmh = Math.round(data.current?.wind_speed_10m ?? 14);
  const sunriseIso = data.daily?.sunrise?.[0];
  const sunsetIso = data.daily?.sunset?.[0];

  const sunriseMin = parseIsoMinutes(sunriseIso, 6 * 60 + 5);
  const sunsetMin = parseIsoMinutes(sunsetIso, 18 * 60 + 10);
  const timeOfDay = classifyTimeOfDay(currentMinutes, sunriseMin, sunsetMin);
  const condition = classifyWmoCode(code);

  return {
    source: "live",
    location,
    latitude: lat,
    longitude: lon,
    timezone,
    temperatureC: temp,
    feelsLikeC,
    humidity,
    precipitationMm,
    weatherCode: code,
    condition,
    conditionLabel: describeWmoCode(code),
    timeOfDay,
    timeLabel: TIME_LABELS[timeOfDay],
    localTime: clock.formatted,
    cloudCover,
    windKmh,
    sunrise: sunriseIso?.slice(11, 16) ?? "06:05",
    sunset: sunsetIso?.slice(11, 16) ?? "18:10",
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchClientLiveWeather(
  lat: number,
  lon: number,
  location: string
): Promise<WeatherSnapshot | null> {
  try {
    const res = await fetch(buildOpenMeteoUrl(lat, lon), { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as OpenMeteoResponse;
    return parseOpenMeteoResponse(data, lat, lon, location);
  } catch {
    return null;
  }
}
