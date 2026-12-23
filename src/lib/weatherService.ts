export interface HourlyForecastSlot {
  isoTime: string; // e.g. "2026-12-22T10:00"
  dateKey: string; // "2026-12-22"
  hourLabel: string; // "10:00"
  airTemp: number;
  estimatedSnowTemp: number;
  humidity: number;
  snowfallCm: number;
  precipMm: number;
  windKmh: number;
  weatherCode: number;
  conditionLabel: string;
  derivedGrain: 'New' | 'Fine' | 'Coarse' | 'Faceted';
  derivedTrack: 'Hard' | 'Glazed' | 'Soft' | 'Wet' | 'Powder';
}

export interface VenueForecastResponse {
  venueId: string;
  fetchedAt: string;
  fromCache?: boolean;
  days: Array<{
    dateKey: string;
    label: string;
    minTemp: number;
    maxTemp: number;
    totalSnowCm: number;
    slots: HourlyForecastSlot[];
  }>;
}

const CACHE_PREFIX = 'godglid_weather_v1_';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

function mapWeatherCode(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 3) return 'Cloudy';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 67) return 'Rain / Sleet';
  if (code >= 71 && code <= 77) return 'Snowfall';
  if (code >= 85 && code <= 86) return 'Snow Showers';
  if (code >= 80 && code <= 82) return 'Showers';
  return 'Overcast';
}

function deriveSnowPhysics(
  airTemp: number,
  humidity: number,
  snowfallCm: number,
  precipMm: number
): {
  estimatedSnowTemp: number;
  derivedGrain: 'New' | 'Fine' | 'Coarse' | 'Faceted';
  derivedTrack: 'Hard' | 'Glazed' | 'Soft' | 'Wet' | 'Powder';
} {
  // Radiative cooling keeps snow slightly colder than air below freezing, capped at 0°C above freezing
  const estimatedSnowTemp =
    airTemp >= 0.5
      ? 0
      : Number(Math.min(0, airTemp - (humidity < 70 ? 1.8 : 1.0)).toFixed(1));

  let derivedGrain: 'New' | 'Fine' | 'Coarse' | 'Faceted' = 'Fine';
  if (snowfallCm >= 0.2) derivedGrain = 'New';
  else if (airTemp >= -1 || precipMm > 0.3) derivedGrain = 'Coarse';
  else if (airTemp <= -9 && humidity < 72) derivedGrain = 'Faceted';

  let derivedTrack: 'Hard' | 'Glazed' | 'Soft' | 'Wet' | 'Powder' = 'Hard';
  if (airTemp >= 0 || precipMm > 0.4) derivedTrack = 'Wet';
  else if (snowfallCm >= 0.5 && airTemp <= -4) derivedTrack = 'Powder';
  else if (snowfallCm >= 0.2) derivedTrack = 'Soft';
  else if (humidity >= 85 && airTemp >= -3) derivedTrack = 'Glazed';

  return { estimatedSnowTemp, derivedGrain, derivedTrack };
}

export async function fetchVenueHourlyForecast(
  venueId: string,
  lat: number,
  lon: number
): Promise<VenueForecastResponse> {
  const cacheKey = `${CACHE_PREFIX}${venueId}`;

  // Check fresh local cache first
  let cached: VenueForecastResponse | null = null;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      cached = JSON.parse(raw) as VenueForecastResponse;
      if (Date.now() - new Date(cached.fetchedAt).getTime() < CACHE_TTL_MS) {
        return { ...cached, fromCache: true };
      }
    }
  } catch {
    // ignore cache errors
  }

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
      `&hourly=temperature_2m,relative_humidity_2m,snowfall,precipitation,weather_code,wind_speed_10m` +
      `&forecast_days=5&timezone=auto`;

    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Weather API error (${resp.status})`);
    const data = await resp.json();

    const times: string[] = data?.hourly?.time || [];
    const temps: number[] = data?.hourly?.temperature_2m || [];
    const hums: number[] = data?.hourly?.relative_humidity_2m || [];
    const snows: number[] = data?.hourly?.snowfall || [];
    const precips: number[] = data?.hourly?.precipitation || [];
    const codes: number[] = data?.hourly?.weather_code || [];
    const winds: number[] = data?.hourly?.wind_speed_10m || [];

    const dayMap = new Map<string, HourlyForecastSlot[]>();

    for (let i = 0; i < times.length; i++) {
      const iso = times[i];
      const [dateKey, timePart] = iso.split('T');
      const hourNum = Number((timePart || '00:00').split(':')[0]);
      // Focus on race & morning test hours (06:00 - 18:00 in 2-hour steps)
      if (hourNum < 6 || hourNum > 18 || hourNum % 2 !== 0) continue;

      const airTemp = Math.round((temps[i] ?? -4) * 10) / 10;
      const humidity = Math.round(hums[i] ?? 75);
      const snowfallCm = Number((snows[i] ?? 0).toFixed(1));
      const precipMm = Number((precips[i] ?? 0).toFixed(1));
      const windKmh = Math.round(winds[i] ?? 8);
      const weatherCode = codes[i] ?? 1;
      const physics = deriveSnowPhysics(airTemp, humidity, snowfallCm, precipMm);

      const slot: HourlyForecastSlot = {
        isoTime: iso,
        dateKey,
        hourLabel: timePart.slice(0, 5),
        airTemp,
        estimatedSnowTemp: physics.estimatedSnowTemp,
        humidity,
        snowfallCm,
        precipMm,
        windKmh,
        weatherCode,
        conditionLabel: mapWeatherCode(weatherCode),
        derivedGrain: physics.derivedGrain,
        derivedTrack: physics.derivedTrack,
      };

      if (!dayMap.has(dateKey)) dayMap.set(dateKey, []);
      dayMap.get(dateKey)!.push(slot);
    }

    const days = Array.from(dayMap.entries()).map(([dateKey, slots]) => {
      const d = new Date(`${dateKey}T12:00:00`);
      const label = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      const minTemp = Math.min(...slots.map((s) => s.airTemp));
      const maxTemp = Math.max(...slots.map((s) => s.airTemp));
      const totalSnowCm = Number(slots.reduce((a, b) => a + b.snowfallCm, 0).toFixed(1));
      return { dateKey, label, minTemp, maxTemp, totalSnowCm, slots };
    });

    const result: VenueForecastResponse = {
      venueId,
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      days,
    };

    try {
      localStorage.setItem(cacheKey, JSON.stringify(result));
    } catch {
      // ignore storage quota errors
    }

    return result;
  } catch (err) {
    // Graceful offline fallback to stale cache if available
    if (cached) {
      return { ...cached, fromCache: true };
    }
    throw err;
  }
}

export interface LocalWeather {
  latitude: number;
  longitude: number;
  airTemp: number;
  humidity: number | null;
}

/** Where the user stands, or null when the browser gives no position. */
export async function getPosition(): Promise<GeolocationCoordinates | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (position) => resolve(position.coords),
      () => resolve(null),
      { timeout: 8000 }
    );
  });
}

/** Air temperature and humidity now. */
export async function fetchWeatherAt(coords: { latitude: number; longitude: number }): Promise<LocalWeather> {
  // Two decimals is about 1 km: enough for weather, without sending the exact position
  const latitude = Number(coords.latitude.toFixed(2));
  const longitude = Number(coords.longitude.toFixed(2));
  const resp = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
      '&current=temperature_2m,relative_humidity_2m'
  );
  if (!resp.ok) throw new Error(`Weather API error (${resp.status})`);
  const { current } = await resp.json();
  if (typeof current?.temperature_2m !== 'number') throw new Error('Weather API returned no temperature');
  return {
    latitude,
    longitude,
    airTemp: current.temperature_2m,
    humidity:
      typeof current.relative_humidity_2m === 'number' ? Math.round(current.relative_humidity_2m) : null,
  };
}

/** Air temperature and humidity where the user stands. `denied` means the browser gave no position. */
export async function fetchLocalWeather(): Promise<LocalWeather | 'denied'> {
  const position = await getPosition();
  return position ? fetchWeatherAt(position) : 'denied';
}

const PLACE_KEY = 'godglid_weather_place_v1';

export interface DayForecast {
  dateKey: string;
  airTemp: number;
  snowfallCm: number;
  /** Every second hour of the day that has not passed. */
  hours: { label: string; airTemp: number }[];
}

/** One line per day, taken at 10:00 or the first later hour that has not passed. */
export function pickDailyForecast(days: VenueForecastResponse['days'], nowLocalIso: string): DayForecast[] {
  return days.flatMap(({ dateKey, slots, totalSnowCm }) => {
    const slot = slots.find((s) => s.hourLabel >= '10:00' && s.isoTime >= nowLocalIso);
    const hours = slots
      .filter((s) => s.isoTime >= nowLocalIso)
      .map((s) => ({ label: s.hourLabel, airTemp: s.airTemp }));
    return slot ? [{ dateKey, airTemp: slot.airTemp, snowfallCm: totalSnowCm, hours }] : [];
  });
}

export interface ForecastPlace {
  latitude: number;
  longitude: number;
  /** Missing when it is the user's own position. */
  name?: string;
}

/** Forecast for a place, or for the last one used. The place is kept on this device only. */
export async function fetchPlaceForecast(
  place?: ForecastPlace
): Promise<{ place: ForecastPlace; days: DayForecast[] } | null> {
  let target = place;
  try {
    if (place) localStorage.setItem(PLACE_KEY, JSON.stringify(place));
    else target = JSON.parse(localStorage.getItem(PLACE_KEY) || 'null') ?? undefined;
  } catch {
    // Storage is blocked; the forecast still works for this visit
  }
  if (!target) return null;
  const { latitude, longitude } = target;
  const { days } = await fetchVenueHourlyForecast(`here_${latitude}_${longitude}`, latitude, longitude);
  return {
    place: target,
    days: pickDailyForecast(days, new Date().toLocaleString('sv-SE').replace(' ', 'T').slice(0, 16)),
  };
}

const NOMINATIM = 'https://nominatim.openstreetmap.org';

/** What people nearby call the area. Empty when the map has no name for it. */
export async function fetchPlaceName(
  { latitude, longitude }: { latitude: number; longitude: number },
  lang: 'no' | 'en'
): Promise<string> {
  const resp = await fetch(
    `${NOMINATIM}/reverse?format=jsonv2&zoom=14&lat=${latitude.toFixed(3)}&lon=${longitude.toFixed(3)}&accept-language=${lang}`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!resp.ok) throw new Error(`Place name error (${resp.status})`);
  const { address = {} } = await resp.json();
  const { village, hamlet, neighbourhood, quarter, suburb, town, city, municipality } = address;
  return village || hamlet || neighbourhood || quarter || suburb || town || city || municipality || '';
}

export type FoundPlace = ForecastPlace & { name: string; region: string };

/** Ski stadiums and tracks are in OpenStreetMap, but not in Open-Meteo's list of towns. */
async function searchMap(query: string, lang: 'no' | 'en'): Promise<FoundPlace[]> {
  const resp = await fetch(
    `${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=8&q=${encodeURIComponent(query)}&accept-language=${lang}`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!resp.ok) throw new Error(`Place search error (${resp.status})`);
  const results: { name: string; lat: string; lon: string; address?: Record<string, string> }[] = await resp.json();
  const seen = new Set<string>();
  return results
    .map(({ name, lat, lon, address = {} }) => ({
      name,
      latitude: Number(Number(lat).toFixed(3)),
      longitude: Number(Number(lon).toFixed(3)),
      region: [address.municipality || address.town || address.city, address.county || address.state, address.country]
        .filter((part, i, all) => part && part !== name && all.indexOf(part) === i)
        .join(', '),
    }))
    // One ski area is often several tracks with the same name
    .filter(({ name, region }) => name && !seen.has(`${name}|${region}`) && seen.add(`${name}|${region}`))
    .slice(0, 5);
}

async function searchTowns(query: string, lang: 'no' | 'en'): Promise<FoundPlace[]> {
  const resp = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=${lang}`
  );
  if (!resp.ok) throw new Error(`Place search error (${resp.status})`);
  const { results = [] } = await resp.json();
  return results.map((r: { name: string; latitude: number; longitude: number; admin1?: string; country?: string }) => ({
    name: r.name,
    latitude: Number(r.latitude.toFixed(3)),
    longitude: Number(r.longitude.toFixed(3)),
    region: [r.admin1, r.country].filter(Boolean).join(', '),
  }));
}

/** Finds places by name. Empty when nothing matches. */
export async function searchPlaces(query: string, lang: 'no' | 'en'): Promise<FoundPlace[]> {
  const found = await searchMap(query, lang).catch(() => []);
  return found.length > 0 ? found : searchTowns(query, lang);
}
