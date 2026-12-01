import { calculateCpcbAqi } from '@/lib/cpcbAqi';
import { getConfiguredApiKey } from '@/lib/env';
import type { AqiObservation } from '@/types';

const OPENAQ_BASE = import.meta.env.DEV ? '/api/openaq' : 'https://api.openaq.org/v3';
const INDIA_BBOX: [number, number, number, number] = [68.1, 6.7, 97.4, 35.5];

export interface OpenAqSensorSummary {
  id: number;
  name: string;
  parameter: string;
  units: string;
  latestValue: number | null;
  lastUpdated: string | null;
}

export interface OpenAqLocation {
  id: number;
  name: string;
  city: string | null;
  state: string | null;
  countryCode: string;
  latitude: number;
  longitude: number;
  isMobile: boolean;
  lastUpdated: string | null;
  sensors: OpenAqSensorSummary[];
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
  o3: number | null;
  cpcbAqi: number | null;
  aqiCategory: string | null;
  dominantPollutant: string | null;
}

export interface OpenAqQueryOptions {
  coordinates?: [number, number];
  radiusMeters?: number;
  bbox?: [number, number, number, number];
  limit?: number;
  fetchLatest?: boolean;
}

export interface OpenAqResult {
  locations: OpenAqLocation[];
  observations: AqiObservation[];
  configured: boolean;
  isLive: boolean;
  error: string | null;
}

interface RawOpenAqSensor {
  id: number;
  name?: string;
  parameter?: { name?: string; units?: string };
}

interface RawOpenAqLocation {
  id: number;
  name?: string | null;
  locality?: string | null;
  country?: { code?: string; name?: string } | null;
  coordinates?: { latitude?: number; longitude?: number } | null;
  isMobile?: boolean;
  datetimeLast?: { utc?: string } | null;
  sensors?: RawOpenAqSensor[];
}

interface RawOpenAqLatestRow {
  datetime?: { utc?: string };
  value?: number;
  sensorsId?: number;
}

function normalizeParameterName(raw: string | undefined): string {
  const s = (raw ?? '').toLowerCase().trim();
  if (s === 'pm2.5' || s === 'pm25') return 'pm25';
  if (s === 'pm10') return 'pm10';
  if (s === 'no2') return 'no2';
  if (s === 'so2') return 'so2';
  if (s === 'co') return 'co';
  if (s === 'o3') return 'o3';
  return s;
}

/**
 * Normalizes gas and particulate concentrations into µg/m³ (matching calculateCpcbAqi inputs).
 */
function toUgPerM3(parameter: string, value: number, units: string): number {
  const u = units.toLowerCase();
  if (parameter === 'co') {
    if (u.includes('mg')) return value * 1000;
    if (u.includes('ppm')) return value * 1145;
    if (u.includes('ppb')) return value * 1.145;
  }
  if (parameter === 'no2') {
    if (u.includes('ppm')) return value * 1880;
    if (u.includes('ppb')) return value * 1.88;
  }
  if (parameter === 'so2') {
    if (u.includes('ppm')) return value * 2620;
    if (u.includes('ppb')) return value * 2.62;
  }
  if (parameter === 'o3') {
    if (u.includes('ppm')) return value * 1960;
    if (u.includes('ppb')) return value * 1.96;
  }
  if (u.includes('mg')) return value * 1000;
  return value;
}

async function fetchLocationLatest(
  locationId: number,
  apiKey: string,
): Promise<RawOpenAqLatestRow[]> {
  const res = await fetch(`${OPENAQ_BASE}/locations/${locationId}/latest`, {
    method: 'GET',
    headers: {
      'X-API-Key': apiKey,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { results?: RawOpenAqLatestRow[] };
  return Array.isArray(json.results) ? json.results : [];
}

/**
 * Queries OpenAQ v3 locations sorted by recency, fetches latest active sensor readings,
 * converts concentrations to µg/m³, and derives Indian CPCB AQI.
 */
export async function fetchOpenAqLocations(
  options: OpenAqQueryOptions = {},
): Promise<OpenAqResult> {
  const apiKey = getConfiguredApiKey(import.meta.env.VITE_OPENAQ_API_KEY);
  if (!apiKey) {
    return { locations: [], observations: [], configured: false, isLive: false, error: null };
  }

  try {
    const params = new URLSearchParams();
    if (options.coordinates) {
      const [lat, lng] = options.coordinates;
      params.set('coordinates', `${lat},${lng}`);
      const clampedRadius = Math.max(100, Math.min(25000, Math.round(options.radiusMeters ?? 25000)));
      params.set('radius', String(clampedRadius));
      params.set('limit', String(options.limit ?? 25));
    } else {
      const bbox = options.bbox ?? INDIA_BBOX;
      params.set('bbox', bbox.join(','));
      // OpenAQ sorts bbox results by location id ASC; pull enough rows to surface recently active sensors
      params.set('limit', String(Math.max(options.limit ?? 25, 100)));
    }

    const response = await fetch(`${OPENAQ_BASE}/locations?${params.toString()}`, {
      method: 'GET',
      headers: {
        'X-API-Key': apiKey,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!response.ok) {
      return {
        locations: [],
        observations: [],
        configured: true,
        isLive: false,
        error: `OpenAQ API responded with HTTP ${response.status}`,
      };
    }

    const payload = (await response.json()) as { results?: RawOpenAqLocation[] };
    const rawList = Array.isArray(payload.results) ? payload.results : [];

    // Prioritize stations with verified timestamps updated in the last 30 days
    const thirtyDaysAgo = Date.now() - 30 * 86400000;
    const activeLocations = rawList
      .filter((loc) => {
        const ts = loc.datetimeLast?.utc ? new Date(loc.datetimeLast.utc).getTime() : 0;
        return Number.isFinite(ts) && ts >= thirtyDaysAgo;
      })
      .sort(
        (a, b) =>
          new Date(b.datetimeLast?.utc ?? 0).getTime() - new Date(a.datetimeLast?.utc ?? 0).getTime(),
      );

    const prioritized = activeLocations.length > 0 ? activeLocations : rawList;

    const latestByLocation = new Map<number, RawOpenAqLatestRow[]>();
    if (options.fetchLatest !== false && prioritized.length > 0) {
      const subset = prioritized.slice(0, 10);
      const settled = await Promise.allSettled(
        subset.map(async (loc) => ({
          id: loc.id,
          rows: await fetchLocationLatest(loc.id, apiKey),
        })),
      );
      for (const item of settled) {
        if (item.status === 'fulfilled') {
          latestByLocation.set(item.value.id, item.value.rows);
        }
      }
    }

    const locations: OpenAqLocation[] = [];
    const observations: AqiObservation[] = [];

    for (const loc of prioritized) {
      const lat = loc.coordinates?.latitude;
      const lng = loc.coordinates?.longitude;
      if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        continue;
      }

      const latestRows = latestByLocation.get(loc.id) ?? [];
      const valueBySensor = new Map<number, { value: number; utc: string | null }>();
      for (const row of latestRows) {
        if (typeof row.sensorsId === 'number' && typeof row.value === 'number' && Number.isFinite(row.value) && row.value >= 0) {
          valueBySensor.set(row.sensorsId, {
            value: row.value,
            utc: row.datetime?.utc ?? null,
          });
        }
      }

      const sensors: OpenAqSensorSummary[] = (loc.sensors ?? []).map((s) => {
        const latest = valueBySensor.get(s.id);
        return {
          id: s.id,
          name: s.name ?? s.parameter?.name ?? 'sensor',
          parameter: normalizeParameterName(s.parameter?.name),
          units: s.parameter?.units ?? 'µg/m³',
          latestValue: latest?.value ?? null,
          lastUpdated: latest?.utc ?? null,
        };
      });

      const pickPollutant = (targetParam: string): number | null => {
        // A station often has duplicate legacy + modern sensors; choose the most recently updated non-null sensor
        const matches = sensors
          .filter((s) => s.parameter === targetParam && s.latestValue !== null)
          .sort(
            (a, b) =>
              new Date(b.lastUpdated ?? 0).getTime() - new Date(a.lastUpdated ?? 0).getTime(),
          );
        const match = matches[0];
        if (!match || match.latestValue === null) return null;
        return Number(toUgPerM3(targetParam, match.latestValue, match.units).toFixed(2));
      };

      const pm25 = pickPollutant('pm25');
      const pm10 = pickPollutant('pm10');
      const no2 = pickPollutant('no2');
      const so2 = pickPollutant('so2');
      const co = pickPollutant('co');
      const o3 = pickPollutant('o3');

      const hasPollutant = pm25 !== null || pm10 !== null || no2 !== null || so2 !== null || co !== null || o3 !== null;
      const cpcb = hasPollutant
        ? calculateCpcbAqi({
            pm25: pm25 ?? 0,
            pm10: pm10 ?? 0,
            no2: no2 ?? 0,
            so2: so2 ?? 0,
            co: co ?? 0,
            o3: o3 ?? 0,
          })
        : null;

      const observedAt =
        sensors.find((s) => s.lastUpdated)?.lastUpdated ??
        loc.datetimeLast?.utc ??
        new Date().toISOString();

      const cityName = (loc.locality || loc.name || `Station ${loc.id}`).trim();

      locations.push({
        id: loc.id,
        name: loc.name ?? cityName,
        city: loc.locality ?? null,
        state: loc.country?.name ?? 'India',
        countryCode: loc.country?.code ?? 'IN',
        latitude: lat,
        longitude: lng,
        isMobile: Boolean(loc.isMobile),
        lastUpdated: observedAt,
        sensors,
        pm25,
        pm10,
        no2,
        so2,
        co,
        o3,
        cpcbAqi: cpcb?.aqi ?? null,
        aqiCategory: cpcb?.category ?? null,
        dominantPollutant: cpcb?.dominantPollutant ?? null,
      });

      if (cpcb) {
        observations.push({
          id: `openaq-${loc.id}`,
          city: cityName,
          state: loc.locality ?? 'India',
          latitude: lat,
          longitude: lng,
          aqi: cpcb.aqi,
          aqi_category: cpcb.category,
          dominant_pollutant: cpcb.dominantPollutant,
          pm25,
          pm10,
          no2,
          so2,
          co,
          o3,
          data_source: 'openaq-v3',
          observed_at: observedAt,
          created_at: observedAt,
        });
      }
    }

    return {
      locations,
      observations,
      configured: true,
      isLive: observations.length > 0 || locations.length > 0,
      error: null,
    };
  } catch (err) {
    return {
      locations: [],
      observations: [],
      configured: true,
      isLive: false,
      error: err instanceof Error ? err.message : 'Unable to reach OpenAQ v3 API.',
    };
  }
}
