import { getAqiCategory } from '@/data/indiaData';
import { getConfiguredApiKey } from '@/lib/env';
import type { AqiObservation } from '@/types';

const WAQI_BASE = 'https://api.waqi.info';
const INDIA_BOUNDS = { lat1: 6.7, lng1: 68.1, lat2: 35.5, lng2: 97.4 };

export interface AqicnPollutants {
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  o3: number | null;
  co: number | null;
  so2: number | null;
}

export interface AqicnFeedStation {
  uid: number;
  aqi: number;
  city: string;
  latitude: number;
  longitude: number;
  dominantPollutant: string | null;
  pollutants: AqicnPollutants;
  observedAt: string;
}

export interface AqicnMapStation {
  uid: number;
  aqi: number;
  name: string;
  latitude: number;
  longitude: number;
  observedAt: string | null;
}

interface RawWaqiFeedResponse {
  status?: string;
  data?: {
    idx?: number;
    aqi?: number | string;
    dominentpol?: string;
    city?: { name?: string; geo?: [number, number] };
    iaqi?: Record<string, { v?: number } | undefined>;
    time?: { iso?: string };
  };
}

interface RawWaqiBoundsResponse {
  status?: string;
  data?: Array<{
    uid?: number;
    lat?: number;
    lon?: number;
    aqi?: number | string;
    station?: { name?: string; time?: string };
  }>;
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Fetches detailed real-time AQI and pollutant readings for the nearest AQICN/WAQI station to (lat, lng).
 */
export async function fetchAqicnByGeo(
  lat: number,
  lng: number,
): Promise<{
  station: AqicnFeedStation | null;
  observation: AqiObservation | null;
  configured: boolean;
  isLive: boolean;
  error: string | null;
}> {
  const token = getConfiguredApiKey(import.meta.env.VITE_AQICN_API_TOKEN);
  if (!token) {
    return { station: null, observation: null, configured: false, isLive: false, error: null };
  }

  try {
    const endpoint = `${WAQI_BASE}/feed/geo:${lat};${lng}/?token=${encodeURIComponent(token)}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return {
        station: null,
        observation: null,
        configured: true,
        isLive: false,
        error: `AQICN API responded with HTTP ${response.status}`,
      };
    }

    const payload = (await response.json()) as RawWaqiFeedResponse;
    if (payload.status !== 'ok' || !payload.data) {
      return {
        station: null,
        observation: null,
        configured: true,
        isLive: false,
        error: 'AQICN returned an invalid station response.',
      };
    }

    const rawAqi = Number(payload.data.aqi);
    if (!Number.isFinite(rawAqi)) {
      return { station: null, observation: null, configured: true, isLive: false, error: null };
    }

    const geo = payload.data.city?.geo;
    const stationLat = Array.isArray(geo) && typeof geo[0] === 'number' ? geo[0] : lat;
    const stationLng = Array.isArray(geo) && typeof geo[1] === 'number' ? geo[1] : lng;
    const cityName = payload.data.city?.name?.split(',')[0]?.trim() || 'Monitoring Station';
    const observedAt = payload.data.time?.iso ?? new Date().toISOString();
    const iaqi = payload.data.iaqi ?? {};

    const pollutants: AqicnPollutants = {
      pm25: finiteOrNull(iaqi.pm25?.v),
      pm10: finiteOrNull(iaqi.pm10?.v),
      no2: finiteOrNull(iaqi.no2?.v),
      o3: finiteOrNull(iaqi.o3?.v),
      co: finiteOrNull(iaqi.co?.v),
      so2: finiteOrNull(iaqi.so2?.v),
    };

    const uid = payload.data.idx ?? Math.round((stationLat + 90) * 1000 + stationLng);
    const dominantPollutant = payload.data.dominentpol ?? null;

    const station: AqicnFeedStation = {
      uid,
      aqi: Math.round(rawAqi),
      city: cityName,
      latitude: stationLat,
      longitude: stationLng,
      dominantPollutant,
      pollutants,
      observedAt,
    };

    const observation: AqiObservation = {
      id: `aqicn-${uid}`,
      city: cityName,
      state: payload.data.city?.name ?? 'India',
      latitude: stationLat,
      longitude: stationLng,
      aqi: Math.round(rawAqi),
      aqi_category: getAqiCategory(Math.round(rawAqi)).label,
      dominant_pollutant: dominantPollutant,
      pm25: pollutants.pm25,
      pm10: pollutants.pm10,
      no2: pollutants.no2,
      so2: pollutants.so2,
      co: pollutants.co,
      o3: pollutants.o3,
      data_source: 'aqicn',
      observed_at: observedAt,
      created_at: observedAt,
    };

    return { station, observation, configured: true, isLive: true, error: null };
  } catch (err) {
    return {
      station: null,
      observation: null,
      configured: true,
      isLive: false,
      error: err instanceof Error ? err.message : 'Unable to reach AQICN API.',
    };
  }
}

/**
 * Fetches live AQICN map-bounds stations across India (or custom lat/lng rectangle).
 */
export async function fetchAqicnByBounds(
  bounds = INDIA_BOUNDS,
): Promise<{
  stations: AqicnMapStation[];
  observations: AqiObservation[];
  configured: boolean;
  isLive: boolean;
  error: string | null;
}> {
  const token = getConfiguredApiKey(import.meta.env.VITE_AQICN_API_TOKEN);
  if (!token) {
    return { stations: [], observations: [], configured: false, isLive: false, error: null };
  }

  try {
    const endpoint = `${WAQI_BASE}/map/bounds/?latlng=${bounds.lat1},${bounds.lng1},${bounds.lat2},${bounds.lng2}&token=${encodeURIComponent(token)}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(9000),
    });

    if (!response.ok) {
      return {
        stations: [],
        observations: [],
        configured: true,
        isLive: false,
        error: `AQICN map bounds responded with HTTP ${response.status}`,
      };
    }

    const payload = (await response.json()) as RawWaqiBoundsResponse;
    if (payload.status !== 'ok' || !Array.isArray(payload.data)) {
      return {
        stations: [],
        observations: [],
        configured: true,
        isLive: false,
        error: 'AQICN map bounds returned invalid data.',
      };
    }

    const stations: AqicnMapStation[] = [];
    const observations: AqiObservation[] = [];

    for (const item of payload.data) {
      const aqi = Number(item.aqi);
      if (
        typeof item.lat !== 'number' ||
        typeof item.lon !== 'number' ||
        !Number.isFinite(item.lat) ||
        !Number.isFinite(item.lon) ||
        !Number.isFinite(aqi)
      ) {
        continue;
      }
      const uid = item.uid ?? Math.round((item.lat + 90) * 1000 + item.lon);
      const rawName = item.station?.name?.trim() || `WAQI ${uid}`;
      const city = rawName.split(',')[0].trim();
      const observedAt = item.station?.time ?? new Date().toISOString();

      stations.push({
        uid,
        aqi: Math.round(aqi),
        name: rawName,
        latitude: item.lat,
        longitude: item.lon,
        observedAt,
      });

      observations.push({
        id: `aqicn-${uid}`,
        city,
        state: rawName,
        latitude: item.lat,
        longitude: item.lon,
        aqi: Math.round(aqi),
        aqi_category: getAqiCategory(Math.round(aqi)).label,
        dominant_pollutant: null,
        pm25: null,
        pm10: null,
        no2: null,
        so2: null,
        co: null,
        o3: null,
        data_source: 'aqicn',
        observed_at: observedAt,
        created_at: observedAt,
      });
    }

    return {
      stations,
      observations,
      configured: true,
      isLive: stations.length > 0,
      error: null,
    };
  } catch (err) {
    return {
      stations: [],
      observations: [],
      configured: true,
      isLive: false,
      error: err instanceof Error ? err.message : 'Unable to reach AQICN map bounds API.',
    };
  }
}
