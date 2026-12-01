import { supabase } from '@/lib/supabase';
import type { AqiObservation } from '@/types';
import { generateDemoAqiObservations, generateAqiTrend } from '@/data/demoData';
import { fetchAqicnByBounds, fetchAqicnByGeo } from '@/services/aqicn';
import { fetchOpenAqLocations } from '@/services/openaq';

export interface AqiTrendPoint {
  date: string;
  aqi: number;
  pm25: number;
  pm10: number;
}

function mergeExternalStations(
  baseList: AqiObservation[],
  external: AqiObservation[],
): AqiObservation[] {
  if (external.length === 0) return baseList;

  const byCity = new Map<string, AqiObservation>();
  for (const row of baseList) {
    byCity.set(row.city.toLowerCase(), row);
  }

  for (const ext of external) {
    const key = ext.city.toLowerCase();
    const existing = byCity.get(key);
    if (existing) {
      byCity.set(key, {
        ...existing,
        aqi: ext.aqi > 0 ? ext.aqi : existing.aqi,
        aqi_category: ext.aqi_category ?? existing.aqi_category,
        dominant_pollutant: ext.dominant_pollutant ?? existing.dominant_pollutant,
        pm25: ext.pm25 ?? existing.pm25,
        pm10: ext.pm10 ?? existing.pm10,
        no2: ext.no2 ?? existing.no2,
        so2: ext.so2 ?? existing.so2,
        co: ext.co ?? existing.co,
        o3: ext.o3 ?? existing.o3,
        data_source: ext.data_source,
        observed_at: ext.observed_at || existing.observed_at,
      });
    } else {
      byCity.set(key, ext);
    }
  }

  return Array.from(byCity.values());
}

class AqiService {
  async getAqiObservations(): Promise<{ data: AqiObservation[]; isDemo: boolean; error: string | null }> {
    try {
      const [dbResult, openAqResult, openAqDelhiResult, aqicnResult] = await Promise.allSettled([
        supabase
          .from('aqi_observations')
          .select('*')
          .order('observed_at', { ascending: false })
          .limit(200),
        fetchOpenAqLocations({ limit: 100 }),
        fetchOpenAqLocations({ coordinates: [28.6139, 77.209], radiusMeters: 25000, limit: 12 }),
        fetchAqicnByBounds(),
      ]);

      let baseRows: AqiObservation[] = [];
      let dbError: string | null = null;
      let isDemo = true;

      if (dbResult.status === 'fulfilled' && !dbResult.value.error && dbResult.value.data && dbResult.value.data.length > 0) {
        const latestByCity = new Map<string, AqiObservation>();
        for (const row of dbResult.value.data as AqiObservation[]) {
          const key = row.city.toLowerCase();
          if (!latestByCity.has(key)) {
            latestByCity.set(key, row);
          }
        }
        baseRows = Array.from(latestByCity.values());
        isDemo = false;
      } else if (dbResult.status === 'fulfilled' && dbResult.value.error) {
        dbError = dbResult.value.error.message;
      }

      const openAqObs = [
        ...(openAqResult.status === 'fulfilled' ? openAqResult.value.observations : []),
        ...(openAqDelhiResult.status === 'fulfilled' ? openAqDelhiResult.value.observations : []),
      ];
      const aqicnObs = aqicnResult.status === 'fulfilled' ? aqicnResult.value.observations : [];

      if (baseRows.length === 0 && openAqObs.length === 0 && aqicnObs.length === 0) {
        return { data: generateDemoAqiObservations(), isDemo: true, error: dbError };
      }

      let merged = baseRows;
      if (aqicnObs.length > 0) {
        merged = mergeExternalStations(merged, aqicnObs.slice(0, 60));
        isDemo = false;
      }
      if (openAqObs.length > 0) {
        merged = mergeExternalStations(merged, openAqObs);
        isDemo = false;
      }

      return { data: merged, isDemo, error: null };
    } catch (err) {
      return {
        data: generateDemoAqiObservations(),
        isDemo: true,
        error: err instanceof Error ? err.message : 'Unable to retrieve AQI data.',
      };
    }
  }

  /**
   * Enriches an observation with live AQICN geo station feed and OpenAQ nearby sensors when keys are configured.
   */
  async enrichCityObservation(obs: AqiObservation): Promise<AqiObservation> {
    const [aqicnRes, openAqRes] = await Promise.allSettled([
      fetchAqicnByGeo(obs.latitude, obs.longitude),
      fetchOpenAqLocations({ coordinates: [obs.latitude, obs.longitude], radiusMeters: 25000, limit: 3 }),
    ]);

    let enriched = obs;

    if (aqicnRes.status === 'fulfilled' && aqicnRes.value.observation) {
      const live = aqicnRes.value.observation;
      enriched = {
        ...enriched,
        aqi: live.aqi > 0 ? live.aqi : enriched.aqi,
        aqi_category: live.aqi_category ?? enriched.aqi_category,
        dominant_pollutant: live.dominant_pollutant ?? enriched.dominant_pollutant,
        pm25: live.pm25 ?? enriched.pm25,
        pm10: live.pm10 ?? enriched.pm10,
        no2: live.no2 ?? enriched.no2,
        so2: live.so2 ?? enriched.so2,
        co: live.co ?? enriched.co,
        o3: live.o3 ?? enriched.o3,
        data_source: live.data_source,
        observed_at: live.observed_at,
      };
    }

    if (openAqRes.status === 'fulfilled' && openAqRes.value.observations.length > 0) {
      const nearest = openAqRes.value.observations[0];
      enriched = {
        ...enriched,
        pm25: nearest.pm25 ?? enriched.pm25,
        pm10: nearest.pm10 ?? enriched.pm10,
        no2: nearest.no2 ?? enriched.no2,
        so2: nearest.so2 ?? enriched.so2,
        co: nearest.co ?? enriched.co,
        o3: nearest.o3 ?? enriched.o3,
        dominant_pollutant: nearest.dominant_pollutant ?? enriched.dominant_pollutant,
        data_source: nearest.data_source,
        observed_at: nearest.observed_at,
      };
    }

    return enriched;
  }

  async getAqiByCity(city: string): Promise<{ data: AqiObservation | null; isDemo: boolean; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('aqi_observations')
        .select('*')
        .or(`city.ilike.%${city}%,state.ilike.%${city}%`)
        .order('observed_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        const enriched = await this.enrichCityObservation(data as AqiObservation);
        return { data: enriched, isDemo: false, error: null };
      }

      const demo = generateDemoAqiObservations().find((a) => a.city.toLowerCase() === city.toLowerCase());
      if (demo) {
        const enriched = await this.enrichCityObservation(demo);
        return { data: enriched, isDemo: enriched.data_source === 'simulated', error: null };
      }
      return { data: null, isDemo: true, error: null };
    } catch (err) {
      const demo = generateDemoAqiObservations().find((a) => a.city.toLowerCase() === city.toLowerCase());
      return {
        data: demo ?? null,
        isDemo: true,
        error: err instanceof Error ? err.message : 'Unable to retrieve AQI data.',
      };
    }
  }

  async getAqiTrend(
    city: string,
    days = 30,
  ): Promise<{ data: AqiTrendPoint[]; isDemo: boolean }> {
    try {
      const { data, error } = await supabase
        .from('aqi_observations')
        .select('*')
        .ilike('city', city)
        .gte('observed_at', new Date(Date.now() - days * 86400000).toISOString())
        .order('observed_at', { ascending: true })
        .limit(days);

      if (error) throw error;

      if (data && data.length > 0) {
        return {
          data: (data as AqiObservation[]).map((o) => ({
            date: o.observed_at.split('T')[0],
            aqi: o.aqi,
            pm25: o.pm25 ?? 0,
            pm10: o.pm10 ?? 0,
          })),
          isDemo: false,
        };
      }

      const seed = city.charCodeAt(0) + city.length;
      return { data: generateAqiTrend(days, 150, seed), isDemo: true };
    } catch {
      const seed = city.charCodeAt(0) + city.length;
      return { data: generateAqiTrend(days, 150, seed), isDemo: true };
    }
  }
}

export const aqiService = new AqiService();
