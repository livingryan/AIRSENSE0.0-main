import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { INDIA_CITIES, type IndiaCity } from '../_shared/indiaCities.ts';
import { calculateCpcbAqi } from '../_shared/cpcbAqi.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey, X-Cron-Secret',
};

const CONCURRENCY_LIMIT = 5;
const REQUEST_TIMEOUT_MS = 10000;

interface OpenMeteoAqResponse {
  current?: {
    time?: string;
    pm2_5?: number | null;
    pm10?: number | null;
    carbon_monoxide?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    ozone?: number | null;
    methane?: number | null;
  };
}

interface OpenMeteoWeatherResponse {
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
    wind_direction_10m?: number | null;
    surface_pressure?: number | null;
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function normalizeOpenMeteoUtcTime(rawTime: unknown): string {
  if (typeof rawTime !== 'string' || rawTime.trim() === '') {
    throw new Error('Missing current.time in Open-Meteo response');
  }
  const trimmed = rawTime.trim();
  const hasZone = /([zZ]|[+-]\d{2}:\d{2})$/.test(trimmed);
  let isoCandidate = trimmed;
  if (!hasZone) {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
      isoCandidate = `${trimmed}:00Z`;
    } else {
      isoCandidate = `${trimmed}Z`;
    }
  }
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid Open-Meteo timestamp: ${trimmed}`);
  }
  return parsed.toISOString();
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${new URL(url).hostname}`);
  }
  return (await response.json()) as T;
}

async function ingestCity(
  city: IndiaCity,
  supabaseAdmin: SupabaseClient,
): Promise<{ methaneStored: boolean }> {
  const aqParams = new URLSearchParams({
    latitude: city.latitude.toString(),
    longitude: city.longitude.toString(),
    current: [
      'pm2_5',
      'pm10',
      'carbon_monoxide',
      'nitrogen_dioxide',
      'sulphur_dioxide',
      'ozone',
      'methane',
    ].join(','),
    timezone: 'GMT',
  });

  const wxParams = new URLSearchParams({
    latitude: city.latitude.toString(),
    longitude: city.longitude.toString(),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'wind_speed_10m',
      'wind_direction_10m',
      'surface_pressure',
    ].join(','),
    timezone: 'GMT',
  });

  const [aqData, wxData] = await Promise.all([
    fetchJson<OpenMeteoAqResponse>(
      `https://air-quality-api.open-meteo.com/v1/air-quality?${aqParams}`,
    ),
    fetchJson<OpenMeteoWeatherResponse>(
      `https://api.open-meteo.com/v1/forecast?${wxParams}`,
    ),
  ]);

  if (!aqData.current) {
    throw new Error('Missing current block in Open-Meteo Air Quality response');
  }
  if (!wxData.current) {
    throw new Error('Missing current block in Open-Meteo Weather response');
  }

  const aqObservedAt = normalizeOpenMeteoUtcTime(aqData.current.time);
  const wxObservedAt = normalizeOpenMeteoUtcTime(wxData.current.time);

  const pm25 = finiteOrNull(aqData.current.pm2_5);
  const pm10 = finiteOrNull(aqData.current.pm10);
  const no2 = finiteOrNull(aqData.current.nitrogen_dioxide);
  const so2 = finiteOrNull(aqData.current.sulphur_dioxide);
  // Open-Meteo returns CO in µg/m³; stored as µg/m³ and converted once inside calculateCpcbAqi().
  const co = finiteOrNull(aqData.current.carbon_monoxide);
  const o3 = finiteOrNull(aqData.current.ozone);

  const cpcb = calculateCpcbAqi({ pm25, pm10, no2, so2, co, o3 });

  const { error: aqiError } = await supabaseAdmin.from('aqi_observations').upsert(
    {
      city: city.name,
      state: city.state,
      latitude: city.latitude,
      longitude: city.longitude,
      aqi: cpcb.aqi,
      aqi_category: cpcb.category,
      dominant_pollutant: cpcb.dominantPollutant,
      pm25,
      pm10,
      no2,
      so2,
      co,
      o3,
      data_source: 'open-meteo',
      observed_at: aqObservedAt,
    },
    { onConflict: 'city,observed_at,data_source' },
  );

  if (aqiError) {
    throw new Error(`aqi_observations upsert failed: ${aqiError.message}`);
  }

  const { error: wxError } = await supabaseAdmin.from('weather_observations').upsert(
    {
      city: city.name,
      state: city.state,
      latitude: city.latitude,
      longitude: city.longitude,
      temperature: finiteOrNull(wxData.current.temperature_2m),
      humidity: finiteOrNull(wxData.current.relative_humidity_2m),
      wind_speed: finiteOrNull(wxData.current.wind_speed_10m),
      wind_direction: finiteOrNull(wxData.current.wind_direction_10m),
      pressure: finiteOrNull(wxData.current.surface_pressure),
      data_source: 'open-meteo',
      observed_at: wxObservedAt,
    },
    { onConflict: 'city,observed_at,data_source' },
  );

  if (wxError) {
    throw new Error(`weather_observations upsert failed: ${wxError.message}`);
  }

  // Only store a numeric methane value when Open-Meteo actually returns one; otherwise store null.
  const methaneValue = finiteOrNull(aqData.current.methane);

  const { error: methaneError } = await supabaseAdmin.from('methane_observations').upsert(
    {
      city: city.name,
      location_name: city.name,
      state: city.state,
      latitude: city.latitude,
      longitude: city.longitude,
      methane_index: methaneValue,
      methane_unit: 'ug/m3',
      data_source: 'open-meteo',
      observed_at: aqObservedAt,
    },
    { onConflict: 'city,observed_at,data_source' },
  );

  if (methaneError) {
    throw new Error(`methane_observations upsert failed: ${methaneError.message}`);
  }

  return { methaneStored: methaneValue !== null };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const expectedSecret = Deno.env.get('CRON_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!expectedSecret || !supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { error: 'Required edge function environment variables are not configured.' },
      503,
    );
  }

  const providedSecret = req.headers.get('x-cron-secret') ?? '';
  if (!providedSecret || !constantTimeEqual(providedSecret, expectedSecret)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let ok = 0;
  let failed = 0;
  let methaneValuesStored = 0;
  const failures: { city: string; error: string }[] = [];

  for (let i = 0; i < INDIA_CITIES.length; i += CONCURRENCY_LIMIT) {
    const batch = INDIA_CITIES.slice(i, i + CONCURRENCY_LIMIT);
    const results = await Promise.allSettled(
      batch.map(async (city) => {
        const res = await ingestCity(city, supabaseAdmin);
        return { city: city.name, ...res };
      }),
    );

    for (let j = 0; j < results.length; j++) {
      const outcome = results[j];
      const cityName = batch[j].name;
      if (outcome.status === 'fulfilled') {
        ok++;
        if (outcome.value.methaneStored) {
          methaneValuesStored++;
        }
      } else {
        failed++;
        failures.push({
          city: cityName,
          error: outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason),
        });
      }
    }
  }

  return jsonResponse({
    total: INDIA_CITIES.length,
    ok,
    failed,
    methaneValuesStored,
    failures,
  });
});
