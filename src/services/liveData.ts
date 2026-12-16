import type { Place } from "../exploration";

export type GeoPoint = { lat: number; lon: number; label: string };

export type NearbyPlacesResult = {
  places: Place[];
  dataTimestamp: string | null;
  cached: boolean;
};

export type CurrentWeather = {
  temperature: number;
  feelsLike: number;
  humidity: number;
  precipitation: number;
  windSpeed: number;
  weatherCode: number;
  description: string;
  observedAt: string;
  rainProbability: number | null;
};

export type LocationResult = GeoPoint & {
  id: number;
  country: string;
  admin1?: string;
  timezone?: string;
};

export type CurrentAirQuality = {
  pm2_5: number | null;
  pm10: number | null;
  uvIndex: number | null;
  observedAt: string;
};

export type RoadRoute = {
  distanceKm: number;
  durationMinutes: number;
  legs: Array<{ distanceKm: number; durationMinutes: number }>;
  coordinates: Array<[number, number]>;
  provider: string;
};

const OVERPASS_ENDPOINT = import.meta.env.VITE_OVERPASS_API_URL || "https://overpass-api.de/api/interpreter";
const WEATHER_ENDPOINT = import.meta.env.VITE_WEATHER_API_URL || "https://api.open-meteo.com/v1/forecast";
const GEOCODING_ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";
const AIR_QUALITY_ENDPOINT = "https://air-quality-api.open-meteo.com/v1/air-quality";
const ROUTING_BASE = import.meta.env.VITE_OSRM_BASE_URL || "https://routing.openstreetmap.de";
const PLACE_CACHE_TTL = 30 * 60 * 1000;
const WEATHER_CACHE_TTL = 10 * 60 * 1000;
const ROUTE_CACHE_TTL = 30 * 60 * 1000;
let lastRouteRequestAt = 0;
let lastPlacesRequestAt = 0;

function readCache<T>(key: string, ttl: number): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as { savedAt: number; value: T };
    return Date.now() - entry.savedAt < ttl ? entry.value : null;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), value }));
  } catch {
    // Storage may be disabled or full; the live request still succeeds.
  }
}

function haversineKm(a: GeoPoint, b: GeoPoint) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const lat1 = radians(a.lat);
  const lat2 = radians(b.lat);
  const dLat = lat2 - lat1;
  const dLon = radians(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function mapPoint(lat: number, lon: number, origin: GeoPoint): [number, number] {
  const xScale = 11600 * Math.cos((origin.lat * Math.PI) / 180);
  return [
    300 + (lon - origin.lon) * xScale,
    205 - (lat - origin.lat) * 11600,
  ];
}

function categoryFor(tags: Record<string, string>): string {
  const amenity = tags.amenity || "";
  const tourism = tags.tourism || "";
  const leisure = tags.leisure || "";
  const historic = tags.historic || "";
  const shop = tags.shop || "";

  if (["cafe", "restaurant", "fast_food", "food_court", "ice_cream", "bakery", "bar", "pub"].includes(amenity)) return "Food";
  if (["park", "garden", "nature_reserve", "recreation_ground"].includes(leisure) || tags.natural === "wood") return "Nature";
  if (["museum", "gallery", "artwork", "arts_centre", "theatre"].includes(tourism) || ["theatre", "arts_centre", "library"].includes(amenity) || historic) return "Art & Culture";
  if (["viewpoint", "attraction", "theme_park", "zoo", "aquarium"].includes(tourism)) return "Photography";
  if (["books", "gift", "antiques", "art"].includes(shop)) return "Hidden Gems";
  if (shop) return "Shopping";
  if (["sports_centre", "stadium", "pitch"].includes(leisure) || tourism === "adventure") return "Adventure";
  return "Hidden Gems";
}

function parseListedFee(tags: Record<string, string>): number | null {
  // Treat only an explicit INR amount as a usable fee. A bare number or a
  // foreign-currency amount must not silently become an INR budget value.
  if (tags.fee === "no") return 0;
  const text = tags.charge || tags.price || "";
  const hasINR = /₹|\bINR\b|\bRs\.?/i.test(text) || tags.currency?.toUpperCase() === "INR";
  if (!hasINR) return null;
  const match = text.match(/(?:₹|\bINR\s*|\bRs\.?\s*)(\d+(?:\.\d+)?)(?:\s*(?:INR|Rs\.?))?/i)
    || (tags.currency?.toUpperCase() === "INR" ? text.match(/(\d+(?:\.\d+)?)/) : null);
  return match ? Number(match[1]) : null;
}

function imageFromTags(tags: Record<string, string>): string | undefined {
  const commons = tags.wikimedia_commons;
  if (commons?.startsWith("File:")) {
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(commons.slice(5))}`;
  }
  const image = tags.image;
  return image?.startsWith("https://") ? image : undefined;
}

function toPlace(element: any, origin: GeoPoint): Place | null {
  const tags = (element.tags || {}) as Record<string, string>;
  const name = tags["name:en"] || tags.name;
  const lat = typeof element.lat === "number" ? element.lat : element.center?.lat;
  const lon = typeof element.lon === "number" ? element.lon : element.center?.lon;
  if (!name || typeof lat !== "number" || typeof lon !== "number") return null;

  const category = categoryFor(tags);
  const area = tags["addr:suburb"] || tags["addr:neighbourhood"] || tags["addr:district"] || tags["addr:city"] || "Nearby";
  const kind = tags.tourism || tags.amenity || tags.leisure || tags.historic || tags.shop || "place";
  const originalId = Number(element.id);
  if (!Number.isSafeInteger(originalId)) return null;
  const typeOffset = element.type === "way" ? 1_000_000_000_000 : element.type === "relation" ? 2_000_000_000_000 : 0;
  const id = originalId + typeOffset;

  const distance = haversineKm(origin, { lat, lon, label: name });
  const duration = category === "Nature" ? 45 : category === "Art & Culture" ? 40 : category === "Food" ? 30 : 35;
  const description = tags["description:en"] || tags.description || tags.short_description || `${name} is listed on OpenStreetMap as ${kind.replaceAll("_", " ")}.`;
  const wheelchair = tags.wheelchair;
  const access = wheelchair === "yes" ? "OpenStreetMap lists wheelchair access." : wheelchair === "no" ? "OpenStreetMap marks this place as not wheelchair accessible." : wheelchair === "limited" ? "OpenStreetMap lists limited wheelchair access." : "Accessibility information is not listed in OpenStreetMap.";

  return {
    id,
    name,
    category,
    area,
    km: Number(distance.toFixed(1)),
    cost: parseListedFee(tags),
    duration,
    rating: "Not rated",
    reviews: "Not available",
    hours: tags.opening_hours || "Not listed",
    point: mapPoint(lat, lon, origin),
    desc: description,
    activity: `Explore this ${kind.replaceAll("_", " ")} and check its locally listed details before visiting.`,
    access,
    lat,
    lon,
    website: tags.website || tags["contact:website"],
    phone: tags.phone || tags["contact:phone"],
    imageUrl: imageFromTags(tags),
    sourceUrl: `https://www.openstreetmap.org/${element.type}/${originalId}`,
  };
}

export async function fetchNearbyPlaces(origin: GeoPoint, options: { forceRefresh?: boolean; signal?: AbortSignal } = {}): Promise<NearbyPlacesResult> {
  const cacheKey = `waypoint-osm-places-v1-${origin.lat.toFixed(2)}-${origin.lon.toFixed(2)}`;
  if (!options.forceRefresh) {
    const cached = readCache<Omit<NearbyPlacesResult, "cached">>(cacheKey, PLACE_CACHE_TTL);
    if (cached) return { ...cached, cached: true };
  }

  const requestWait = Math.max(0, 15000 - (Date.now() - lastPlacesRequestAt));
  if (requestWait) {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(resolve, requestWait);
      options.signal?.addEventListener("abort", () => {
        window.clearTimeout(timer);
        reject(new DOMException("Place request cancelled", "AbortError"));
      }, { once: true });
    });
  }
  if (options.signal?.aborted) throw new DOMException("Place request cancelled", "AbortError");
  lastPlacesRequestAt = Date.now();

  const radius = 2500;
  const { lat, lon } = origin;
  const query = `[out:json][timeout:25];(
    nwr(around:${radius},${lat},${lon})["name"]["tourism"~"^(attraction|museum|gallery|artwork|viewpoint|zoo|aquarium|theme_park)$"];
    nwr(around:${radius},${lat},${lon})["name"]["amenity"~"^(cafe|restaurant|fast_food|food_court|ice_cream|bakery|bar|pub|library|theatre|arts_centre)$"];
    nwr(around:${radius},${lat},${lon})["name"]["leisure"~"^(park|garden|nature_reserve|recreation_ground|sports_centre|stadium)$"];
    nwr(around:${radius},${lat},${lon})["name"]["historic"];
    nwr(around:${radius},${lat},${lon})["name"]["shop"];
  );out center tags;`;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30000);
  const abort = () => controller.abort();
  options.signal?.addEventListener("abort", abort, { once: true });

  try {
    const response = await fetch(OVERPASS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: new URLSearchParams({ data: query }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(response.status === 429 ? "OpenStreetMap place service is busy. Please wait before refreshing." : `OpenStreetMap place lookup failed (${response.status}).`);
    const payload = await response.json();
    const seen = new Set<string>();
    const rows: Place[] = [];
    for (const element of payload.elements || []) {
      const place = toPlace(element, origin);
      if (!place) continue;
      const dedupe = `${place.name.toLocaleLowerCase()}:${place.lat.toFixed(4)}:${place.lon.toFixed(4)}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      rows.push(place);
    }
    rows.sort((a, b) => a.km - b.km);
    const result = { places: rows.slice(0, 80), dataTimestamp: payload.osm3s?.timestamp_osm_base || null };
    writeCache(cacheKey, result);
    return { ...result, cached: false };
  } finally {
    window.clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abort);
  }
}

function weatherDescription(code: number): string {
  if (code === 0) return "Clear sky";
  if ([1, 2, 3].includes(code)) return "Mainly clear to overcast";
  if ([45, 48].includes(code)) return "Fog";
  if ([51, 53, 55].includes(code)) return "Drizzle";
  if ([56, 57].includes(code)) return "Freezing drizzle";
  if ([61, 63, 65].includes(code)) return "Rain";
  if ([66, 67].includes(code)) return "Freezing rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([85, 86].includes(code)) return "Snow showers";
  if (code === 95 || code === 96 || code === 99) return "Thunderstorm";
  return "Conditions unavailable";
}

export async function fetchCurrentWeather(origin: GeoPoint, signal?: AbortSignal, forceRefresh = false): Promise<CurrentWeather> {
  const cacheKey = `waypoint-weather-v1-${origin.lat.toFixed(2)}-${origin.lon.toFixed(2)}`;
  const cached = readCache<CurrentWeather>(cacheKey, WEATHER_CACHE_TTL);
  if (cached && !forceRefresh) return cached;

  const url = new URL(WEATHER_ENDPOINT);
  url.search = new URLSearchParams({
    latitude: String(origin.lat),
    longitude: String(origin.lon),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
    hourly: "precipitation_probability",
    forecast_days: "1",
    timezone: "auto",
  }).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Weather lookup failed (${response.status}).`);
  const payload = await response.json();
  const current = payload.current;
  if (!current) throw new Error("Current weather was not included in the response.");
  const hourlyTimes: string[] = payload.hourly?.time || [];
  const currentHour = String(current.time || "").slice(0, 13);
  const hourlyIndex = hourlyTimes.findIndex((value) => value.slice(0, 13) === currentHour);
  const result: CurrentWeather = {
    temperature: Number(current.temperature_2m),
    feelsLike: Number(current.apparent_temperature),
    humidity: Number(current.relative_humidity_2m),
    precipitation: Number(current.precipitation),
    windSpeed: Number(current.wind_speed_10m),
    weatherCode: Number(current.weather_code),
    description: weatherDescription(Number(current.weather_code)),
    observedAt: String(current.time || ""),
    rainProbability: hourlyIndex >= 0 ? Number(payload.hourly.precipitation_probability[hourlyIndex]) : null,
  };
  writeCache(cacheKey, result);
  return result;
}

export async function fetchRoadRoute(points: GeoPoint[], mode: string, signal?: AbortSignal): Promise<RoadRoute> {
  if (points.length < 2) throw new Error("At least two locations are needed to calculate a route.");
  if (mode === "Public Transport") throw new Error("Live public-transport routing is not available from this routing service yet.");
  const profile = mode === "Cycling" ? "routed-bike" : mode === "Driving" ? "routed-car" : "routed-foot";
  const routeKey = `waypoint-road-route-v1-${profile}-${points.map(p => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`).join(";")}`;
  const cached = readCache<RoadRoute>(routeKey, ROUTE_CACHE_TTL);
  if (cached) return cached;
  const wait = Math.max(0, 1000 - (Date.now() - lastRouteRequestAt));
  if (wait) await new Promise((resolve) => window.setTimeout(resolve, wait));
  if (signal?.aborted) throw new DOMException("Route request cancelled", "AbortError");
  lastRouteRequestAt = Date.now();

  const coordinates = points.map(p => `${p.lon},${p.lat}`).join(";");
  const url = `${ROUTING_BASE}/${profile}/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`OpenStreetMap route lookup failed (${response.status}).`);
  const payload = await response.json();
  const route = payload.routes?.[0];
  if (payload.code !== "Ok" || !route) throw new Error("No road route was found for these stops.");
  const legs = (route.legs || []).map((leg: any) => ({
    distanceKm: Number(leg.distance) / 1000,
    durationMinutes: Number(leg.duration) / 60,
  }));
  const result: RoadRoute = {
    distanceKm: Number(route.distance) / 1000,
    durationMinutes: Number(route.duration) / 60,
    legs,
    coordinates: route.geometry?.coordinates || [],
    provider: "FOSSGIS / OpenStreetMap routing",
  };
  writeCache(routeKey, result);
  return result;
}


export async function searchLocations(query: string, signal?: AbortSignal): Promise<LocationResult[]> {
  const term = query.trim();
  if (term.length < 2) return [];
  const url = new URL(GEOCODING_ENDPOINT);
  url.search = new URLSearchParams({ name: term, count: "8", language: "en", format: "json" }).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Location search failed (${response.status}).`);
  const payload = await response.json();
  return (payload.results || []).map((item: any) => ({
    id: Number(item.id),
    lat: Number(item.latitude),
    lon: Number(item.longitude),
    label: [item.name, item.admin1, item.country].filter(Boolean).join(", "),
    country: String(item.country || ""),
    admin1: item.admin1 ? String(item.admin1) : undefined,
    timezone: item.timezone ? String(item.timezone) : undefined,
  })).filter((item: LocationResult) => Number.isFinite(item.lat) && Number.isFinite(item.lon));
}

export async function fetchCurrentAirQuality(origin: GeoPoint, signal?: AbortSignal, forceRefresh = false): Promise<CurrentAirQuality> {
  const cacheKey = `waypoint-air-quality-v1-${origin.lat.toFixed(2)}-${origin.lon.toFixed(2)}`;
  const cached = readCache<CurrentAirQuality>(cacheKey, WEATHER_CACHE_TTL);
  if (cached && !forceRefresh) return cached;

  const url = new URL(AIR_QUALITY_ENDPOINT);
  url.search = new URLSearchParams({
    latitude: String(origin.lat),
    longitude: String(origin.lon),
    current: "pm2_5,pm10,uv_index",
    timezone: "auto",
  }).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Air-quality lookup failed (${response.status}).`);
  const payload = await response.json();
  const current = payload.current;
  if (!current) throw new Error("Current air-quality data was not included in the response.");
  const result: CurrentAirQuality = {
    pm2_5: Number.isFinite(Number(current.pm2_5)) ? Number(current.pm2_5) : null,
    pm10: Number.isFinite(Number(current.pm10)) ? Number(current.pm10) : null,
    uvIndex: Number.isFinite(Number(current.uv_index)) ? Number(current.uv_index) : null,
    observedAt: String(current.time || ""),
  };
  writeCache(cacheKey, result);
  return result;
}
