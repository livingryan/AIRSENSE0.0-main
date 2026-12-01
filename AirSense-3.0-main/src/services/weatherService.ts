import { supabase } from '@/lib/supabase';
import type { WeatherObservation } from '@/types';
import { generateDemoWeatherObservations, generateWeatherTrend } from '@/data/demoData';

export interface WeatherTrendPoint {
  time: string;
  temperature: number;
  humidity: number;
  windSpeed: number;
}

class WeatherService {
  async getWeatherObservations(): Promise<{ data: WeatherObservation[]; isDemo: boolean; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('weather_observations')
        .select('*')
        .order('observed_at', { ascending: false })
        .limit(200);

      if (error) throw error;

      if (!data || data.length === 0) {
        return { data: generateDemoWeatherObservations(), isDemo: true, error: null };
      }

      // Keep the most recent observation per city so repeated hourly runs don't duplicate cities
      const latestByCity = new Map<string, WeatherObservation>();
      for (const row of data as WeatherObservation[]) {
        const key = row.city.toLowerCase();
        if (!latestByCity.has(key)) {
          latestByCity.set(key, row);
        }
      }

      return { data: Array.from(latestByCity.values()), isDemo: false, error: null };
    } catch (err) {
      return {
        data: generateDemoWeatherObservations(),
        isDemo: true,
        error: err instanceof Error ? err.message : 'Weather data temporarily unavailable.',
      };
    }
  }

  async getWeatherByCity(city: string): Promise<{ data: WeatherObservation | null; isDemo: boolean; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('weather_observations')
        .select('*')
        .or(`city.ilike.%${city}%,state.ilike.%${city}%`)
        .order('observed_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      if (data) return { data: data as WeatherObservation, isDemo: false, error: null };

      const demo = generateDemoWeatherObservations().find((w) => w.city.toLowerCase() === city.toLowerCase());
      return { data: demo ?? null, isDemo: true, error: null };
    } catch (err) {
      const demo = generateDemoWeatherObservations().find((w) => w.city.toLowerCase() === city.toLowerCase());
      return {
        data: demo ?? null,
        isDemo: true,
        error: err instanceof Error ? err.message : 'Weather data temporarily unavailable.',
      };
    }
  }

  async getWeatherTrend(
    city: string,
    hours = 24,
    _baseTemp = 28,
  ): Promise<{ data: WeatherTrendPoint[]; isDemo: boolean }> {
    try {
      const { data, error } = await supabase
        .from('weather_observations')
        .select('*')
        .ilike('city', city)
        .gte('observed_at', new Date(Date.now() - hours * 3600000).toISOString())
        .order('observed_at', { ascending: true })
        .limit(hours);

      if (error) throw error;

      if (data && data.length > 0) {
        return {
          data: (data as WeatherObservation[]).map((o) => ({
            time: o.observed_at,
            temperature: o.temperature ?? 0,
            humidity: o.humidity ?? 0,
            windSpeed: o.wind_speed ?? 0,
          })),
          isDemo: false,
        };
      }

      const seed = city.charCodeAt(0) + city.length;
      return { data: generateWeatherTrend(hours, _baseTemp, seed), isDemo: true };
    } catch {
      const seed = city.charCodeAt(0) + city.length;
      return { data: generateWeatherTrend(hours, _baseTemp, seed), isDemo: true };
    }
  }
}

export const weatherService = new WeatherService();
