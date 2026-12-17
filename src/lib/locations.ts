export interface GeocodedPlace {
  name: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

// High-precision coordinates for Maldivian islands & cities (instant local match)
export const MALDIVES_ISLANDS: {
  aliases: string[];
  name: string;
  latitude: number;
  longitude: number;
}[] = [
  {
    aliases: ["nellaidhoo", "hdh nellaidhoo", "nellaidhoo, maldives"],
    name: "Nellaidhoo, Maldives",
    latitude: 6.7151,
    longitude: 72.9468,
  },
  {
    aliases: ["kulhudhuffushi", "kulhudhuffushi city", "hdh kulhudhuffushi"],
    name: "Kulhudhuffushi, Maldives",
    latitude: 6.6221,
    longitude: 73.07,
  },
  {
    aliases: ["hanimaadhoo", "hdh hanimaadhoo"],
    name: "Hanimaadhoo, Maldives",
    latitude: 6.7647,
    longitude: 73.1753,
  },
  {
    aliases: ["nolhivaram", "nolhivaranfaru"],
    name: "Nolhivaram, Maldives",
    latitude: 6.5572,
    longitude: 73.0778,
  },
  {
    aliases: ["vaikaradhoo", "hdh vaikaradhoo"],
    name: "Vaikaradhoo, Maldives",
    latitude: 6.5494,
    longitude: 72.9533,
  },
  {
    aliases: ["male", "malé", "male, maldives", "malé, maldives"],
    name: "Malé, Maldives",
    latitude: 4.1755,
    longitude: 73.5093,
  },
  {
    aliases: ["hulhumale", "hulhumalé"],
    name: "Hulhumalé, Maldives",
    latitude: 4.2117,
    longitude: 73.5401,
  },
  {
    aliases: ["addu", "addu city", "hithadhoo"],
    name: "Addu City, Maldives",
    latitude: -0.6061,
    longitude: 73.0897,
  },
  {
    aliases: ["fuvahmulah", "fuvahmulah city"],
    name: "Fuvahmulah, Maldives",
    latitude: -0.2988,
    longitude: 73.424,
  },
  {
    aliases: ["thinadhoo", "gd thinadhoo"],
    name: "Thinadhoo, Maldives",
    latitude: 0.5306,
    longitude: 72.9997,
  },
  {
    aliases: ["naifaru", "lh naifaru"],
    name: "Naifaru, Maldives",
    latitude: 5.4444,
    longitude: 73.3657,
  },
  {
    aliases: ["eydhafushi", "b eydhafushi"],
    name: "Eydhafushi, Maldives",
    latitude: 5.1033,
    longitude: 73.0708,
  },
  {
    aliases: ["maafushi", "k maafushi"],
    name: "Maafushi, Maldives",
    latitude: 3.9423,
    longitude: 73.4907,
  },
  {
    aliases: ["dhiffushi", "k dhiffushi"],
    name: "Dhiffushi, Maldives",
    latitude: 4.4422,
    longitude: 73.7136,
  },
  {
    aliases: ["thulusdhoo", "k thulusdhoo"],
    name: "Thulusdhoo, Maldives",
    latitude: 4.3742,
    longitude: 73.6517,
  },
  {
    aliases: ["dhidhdhoo", "ha dhidhdhoo"],
    name: "Dhidhdhoo, Maldives",
    latitude: 6.8872,
    longitude: 73.1142,
  },
  {
    aliases: ["funadhoo", "sh funadhoo"],
    name: "Funadhoo, Maldives",
    latitude: 6.1508,
    longitude: 73.2903,
  },
  {
    aliases: ["ungoofaru", "r ungoofaru"],
    name: "Ungoofaru, Maldives",
    latitude: 5.6681,
    longitude: 73.0303,
  },
];

export function matchKnownMaldivesLocation(
  query: string
): GeocodedPlace | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;

  for (const item of MALDIVES_ISLANDS) {
    if (
      item.aliases.some(
        (alias) =>
          normalized === alias ||
          normalized.startsWith(`${alias},`) ||
          normalized.includes(alias)
      )
    ) {
      return {
        name: item.name,
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: "Indian/Maldives",
      };
    }
  }
  return null;
}

export async function geocodeLocation(
  query: string
): Promise<GeocodedPlace | null> {
  const localMatch = matchKnownMaldivesLocation(query);
  if (localMatch) return localMatch;

  const clean = query.split(",")[0]?.trim() || query.trim();
  if (!clean) return null;

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      clean
    )}&count=5&language=en&format=json`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: {
        name: string;
        country?: string;
        admin1?: string;
        latitude: number;
        longitude: number;
        timezone?: string;
      }[];
    };
    const results = json.results;
    if (!results || results.length === 0) return null;

    // Prefer a result matching country keyword if user specified one (e.g. "Maldives")
    const fullLower = query.toLowerCase();
    const best =
      results.find(
        (r) =>
          (r.country && fullLower.includes(r.country.toLowerCase())) ||
          (r.admin1 && fullLower.includes(r.admin1.toLowerCase()))
      ) ?? results[0];

    return {
      name: best.country ? `${best.name}, ${best.country}` : best.name,
      latitude: Number(best.latitude.toFixed(4)),
      longitude: Number(best.longitude.toFixed(4)),
      timezone: best.timezone || "Indian/Maldives",
    };
  } catch {
    return null;
  }
}
