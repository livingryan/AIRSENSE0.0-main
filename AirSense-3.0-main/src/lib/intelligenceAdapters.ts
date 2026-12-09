import type {
  AqiObservation,
  Hotspot,
  MethaneObservation,
  SourceType,
  WeatherObservation,
} from '@/types';
import type { AqiTrendPoint } from '@/services/aqiService';
import type { MethaneTrendPoint } from '@/services/methaneService';
import type { WeatherTrendPoint } from '@/services/weatherService';
import { INDIA_CITIES, type CityPoint, type SourceClass } from '@/data/indiaCities';
import type { AirReading, MethaneSample, MetReading } from '@/intelligence';

export type MethaneInput = Hotspot | MethaneObservation | MethaneTrendPoint | number;

function finite(value: number | null | undefined, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function parseTimestamp(value: string | undefined, fallback = Date.now()): number {
  if (!value) return fallback;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function extractMethanePpb(methane?: MethaneInput | null): number | undefined {
  if (methane === null || methane === undefined) return undefined;
  let raw: number | null = null;
  if (typeof methane === 'number') {
    raw = methane;
  } else if ('methane_index' in methane) {
    raw = methane.methane_index;
  } else if ('value' in methane) {
    raw = methane.value;
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  return raw > 100 ? raw : raw * 1000;
}

export function sourceTypeToClass(source: SourceType | null | undefined): SourceClass | undefined {
  if (!source || source === 'unknown') return undefined;
  if (source === 'oil_gas') return 'oil-gas';
  if (source === 'coal_mining') return 'coal-mining';
  return source;
}

export function findCityContext(
  name?: string | null,
  state?: string | null,
  lat?: number,
  lon?: number,
): CityPoint | undefined {
  const norm = (s: string) => s.trim().toLowerCase();
  if (name) {
    const q = norm(name);
    const exact = INDIA_CITIES.find(
      (c) => norm(c.name) === q || c.id === q || q.includes(norm(c.name)),
    );
    if (exact) return exact;
  }
  if (typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon)) {
    let best: CityPoint | undefined;
    let bestDist = 4; // ~2 degrees radius squared
    for (const c of INDIA_CITIES) {
      const d = (c.lat - lat) ** 2 + (c.lon - lon) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    if (best) return best;
  }
  if (state) {
    const s = norm(state);
    return INDIA_CITIES.find((c) => norm(c.state) === s);
  }
  return undefined;
}

export function toAirReading(
  aqi: AqiObservation | AqiTrendPoint | null | undefined,
  methane?: MethaneInput | null,
  fallbackTimestamp = Date.now(),
): AirReading | null {
  if (!aqi) return null;

  const methanePpb = extractMethanePpb(methane);

  if ('observed_at' in aqi) {
    return {
      aqi: finite(aqi.aqi),
      pm25: finite(aqi.pm25),
      pm10: finite(aqi.pm10),
      no2: finite(aqi.no2),
      so2: finite(aqi.so2),
      co: finite(aqi.co),
      o3: finite(aqi.o3),
      methanePpb,
      timestamp: parseTimestamp(aqi.observed_at, fallbackTimestamp),
    };
  }

  return {
    aqi: finite(aqi.aqi),
    pm25: finite(aqi.pm25),
    pm10: finite(aqi.pm10),
    no2: 0,
    so2: 0,
    co: 0,
    o3: 0,
    methanePpb,
    timestamp: parseTimestamp(aqi.date, fallbackTimestamp),
  };
}

export function toMetReading(
  weather: WeatherObservation | WeatherTrendPoint | null | undefined,
  fallbackTimestamp = Date.now(),
): MetReading | null {
  if (!weather) return null;

  if ('observed_at' in weather) {
    return {
      windSpeed: finite(weather.wind_speed),
      windDir: finite(weather.wind_direction),
      temperature: finite(weather.temperature, 25),
      humidity: finite(weather.humidity, 50),
      precipitation: finite(weather.rainfall, 0),
      timestamp: parseTimestamp(weather.observed_at, fallbackTimestamp),
    };
  }

  return {
    windSpeed: finite(weather.windSpeed),
    windDir: 0,
    temperature: finite(weather.temperature, 25),
    humidity: finite(weather.humidity, 50),
    precipitation: 0,
    timestamp: parseTimestamp(weather.time, fallbackTimestamp),
  };
}

export function toAirHistory(items: (AqiObservation | AqiTrendPoint)[]): AirReading[] {
  return items
    .map((item) => toAirReading(item))
    .filter((item): item is AirReading => item !== null)
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function toMetForecast(items: (WeatherObservation | WeatherTrendPoint)[]): MetReading[] {
  return items
    .map((item) => toMetReading(item))
    .filter((item): item is MetReading => item !== null)
    .sort((a, b) => a.timestamp - b.timestamp);
}

export type MethaneRecordInput =
  | Hotspot
  | MethaneObservation
  | MethaneTrendPoint
  | Record<string, unknown>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null;
}

function firstValue(source: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function finiteNumber(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function epochMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 10_000_000_000 ? value * 1000 : value;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function toMethaneSample(value: MethaneRecordInput | null | undefined): MethaneSample | null {
  if (!value) return null;

  if (
    'methane_index' in value &&
    typeof value.methane_index === 'number' &&
    ('detection_timestamp' in value || 'observed_at' in value)
  ) {
    const raw = value.methane_index;
    if (!Number.isFinite(raw) || raw <= 0) return null;
    const ppb = raw > 100 ? raw : raw * 1000;
    const tsVal = 'detection_timestamp' in value ? value.detection_timestamp : value.observed_at;
    const timestamp = epochMs(tsVal);
    if (timestamp === null) return null;
    const sample: MethaneSample = { ppb, timestamp };
    if ('latitude' in value && typeof value.latitude === 'number' && Number.isFinite(value.latitude)) {
      sample.lat = value.latitude;
    }
    if ('longitude' in value && typeof value.longitude === 'number' && Number.isFinite(value.longitude)) {
      sample.lon = value.longitude;
    }
    return sample;
  }

  if ('date' in value && 'value' in value && typeof value.value === 'number') {
    if (!Number.isFinite(value.value) || value.value <= 0) return null;
    const ppb = value.value > 100 ? value.value : value.value * 1000;
    const timestamp = epochMs(value.date);
    if (timestamp === null) return null;
    return { ppb, timestamp };
  }

  const source = asRecord(value);
  if (!source) return null;

  const rawPpb = finiteNumber(
    firstValue(source, [
      'ppb',
      'methanePpb',
      'methane_ppb',
      'methane_index',
      'concentration',
      'ch4',
      'CH4',
      'value',
    ]),
  );
  const timestamp = epochMs(
    firstValue(source, [
      'timestamp',
      'recordedAt',
      'recorded_at',
      'observedAt',
      'observed_at',
      'detection_timestamp',
      'time',
      'date',
      'created_at',
    ]),
  );

  if (rawPpb === null || rawPpb <= 0 || timestamp === null) return null;
  const ppb = rawPpb > 100 ? rawPpb : rawPpb * 1000;

  const lat = finiteNumber(firstValue(source, ['lat', 'latitude', 'stationLat', 'station_lat']));
  const lon = finiteNumber(
    firstValue(source, ['lon', 'lng', 'longitude', 'stationLon', 'station_lon', 'station_lng']),
  );

  return {
    ppb,
    timestamp,
    ...(lat === null ? {} : { lat }),
    ...(lon === null ? {} : { lon }),
  };
}

export function toMethaneSamples(values: MethaneRecordInput[]): MethaneSample[] {
  const seen = new Set<string>();

  return values
    .map((v) => toMethaneSample(v))
    .filter((sample): sample is MethaneSample => sample !== null)
    .filter((sample) => {
      const key = `${sample.timestamp}:${sample.ppb}:${sample.lat ?? ''}:${sample.lon ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.timestamp - b.timestamp);
}
