import type { TimeOfDay, WeatherCondition } from "./types";

export interface BackdropAsset {
  id: string;
  src: string;
  label: string;
}

export const BACKDROP_ASSETS: BackdropAsset[] = [
  { id: "dawn-clear", src: "/images/backdrops/dawn-clear.jpg", label: "Maldives Dawn" },
  { id: "day-clear", src: "/images/backdrops/day-clear.jpg", label: "Sunny Maldives Day" },
  { id: "day-cloudy", src: "/images/backdrops/day-cloudy.jpg", label: "Cloudy Maldives Day" },
  { id: "day-rain", src: "/images/backdrops/day-rain.jpg", label: "Maldives Daytime Rain" },
  { id: "sunset-clear", src: "/images/backdrops/sunset-clear.jpg", label: "Maldives Golden Sunset" },
  { id: "night-clear", src: "/images/backdrops/night-clear.jpg", label: "Starlit Maldives Night" },
  { id: "night-rain", src: "/images/backdrops/night-rain.jpg", label: "Maldives Night Storm" },
];

export function resolveBackdropId(
  timeOfDay: TimeOfDay,
  weather: WeatherCondition
): string {
  const isWet = weather === "rain" || weather === "storm";

  if (timeOfDay === "night") {
    return isWet ? "night-rain" : "night-clear";
  }
  if (timeOfDay === "sunset") {
    return isWet ? "night-rain" : "sunset-clear";
  }
  if (timeOfDay === "dawn") {
    return isWet ? "day-rain" : "dawn-clear";
  }
  // Daytime
  if (isWet) return "day-rain";
  if (weather === "cloudy") return "day-cloudy";
  return "day-clear";
}

export function resolveBackdropSrc(
  timeOfDay: TimeOfDay,
  weather: WeatherCondition
): string {
  const id = resolveBackdropId(timeOfDay, weather);
  return (
    BACKDROP_ASSETS.find((b) => b.id === id)?.src ||
    "/images/backdrops/day-clear.jpg"
  );
}
