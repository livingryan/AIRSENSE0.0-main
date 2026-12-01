import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Activity, Wind, Thermometer, Radio } from 'lucide-react';
import { aqiService } from '@/services/aqiService';
import { weatherService } from '@/services/weatherService';
import { getAqiCategory } from '@/data/indiaData';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { useAuth } from '@/contexts/AuthContext';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

interface CitySnapshot {
  city: string;
  state: string;
  aqi: number;
  pm25: number | null;
  temperature: number | null;
  windSpeed: number | null;
}

interface StageSnapshot {
  medianAqi: number;
  maxAqi: number;
  maxCity: string;
  avgTemp: number;
  avgWind: number;
  stationCount: number;
  cities: CitySnapshot[];
  isDemo: boolean;
  cachedAt: number;
}

const CACHE_KEY = 'airsense-landing-telemetry-v2';
const CACHE_TTL_MS = 10 * 60 * 1000;

const FALLBACK_SNAPSHOT: StageSnapshot = {
  medianAqi: 142,
  maxAqi: 268,
  maxCity: 'Delhi',
  avgTemp: 29.4,
  avgWind: 11.2,
  stationCount: 40,
  cities: [
    { city: 'Delhi', state: 'Delhi', aqi: 268, pm25: 118, temperature: 31, windSpeed: 8 },
    { city: 'Mumbai', state: 'Maharashtra', aqi: 118, pm25: 46, temperature: 30, windSpeed: 14 },
    { city: 'Bengaluru', state: 'Karnataka', aqi: 74, pm25: 25, temperature: 25, windSpeed: 12 },
    { city: 'Kolkata', state: 'West Bengal', aqi: 164, pm25: 71, temperature: 32, windSpeed: 9 },
  ],
  isDemo: true,
  cachedAt: 0,
};

function readCache(): StageSnapshot | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StageSnapshot;
    if (Date.now() - parsed.cachedAt < CACHE_TTL_MS && Array.isArray(parsed.cities)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCache(snap: StageSnapshot) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage quota errors
  }
}

const easeInOut3 = (x: number) =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

/**
 * Molten-Ink inspired sticky pin-and-expand telemetry stage (`155svh` scroll track
 * with `sticky top-0` viewport frame) that grows from an inset dark-glass card
 * (`clip-path: inset(...)` + `border-radius`) to full-bleed width on scroll.
 */
export function LiveTelemetryStage() {
  const { user } = useAuth();
  const reduced = usePrefersReducedMotion();
  const trackRef = useRef<HTMLElement | null>(null);
  const [expand, setExpand] = useState(reduced ? 1 : 0);
  const [snapshot, setSnapshot] = useState<StageSnapshot>(() => readCache() ?? FALLBACK_SNAPSHOT);

  useEffect(() => {
    const cached = readCache();
    if (cached) {
      setSnapshot(cached);
      return;
    }

    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);

    Promise.all([aqiService.getAqiObservations(), weatherService.getWeatherObservations()])
      .then(([aqiRes, weatherRes]) => {
        if (!active || controller.signal.aborted) return;
        const aqis = aqiRes.data;
        const weathers = weatherRes.data;
        if (!aqis.length) return;

        const sortedAqi = [...aqis].sort((a, b) => a.aqi - b.aqi);
        const medianAqi = Math.round(sortedAqi[Math.floor(sortedAqi.length / 2)]?.aqi ?? 142);
        const top = sortedAqi[sortedAqi.length - 1];

        const weatherByCity = new Map(weathers.map((w) => [w.city.toLowerCase(), w]));
        const validTemps = weathers.map((w) => w.temperature).filter((v): v is number => v != null);
        const validWinds = weathers.map((w) => w.wind_speed).filter((v): v is number => v != null);
        const avgTemp = validTemps.length
          ? Number((validTemps.reduce((s, v) => s + v, 0) / validTemps.length).toFixed(1))
          : 29.4;
        const avgWind = validWinds.length
          ? Number((validWinds.reduce((s, v) => s + v, 0) / validWinds.length).toFixed(1))
          : 11.2;

        const picks = [
          sortedAqi[sortedAqi.length - 1],
          sortedAqi[Math.floor(sortedAqi.length * 0.66)],
          sortedAqi[Math.floor(sortedAqi.length * 0.33)],
          sortedAqi[0],
        ].filter(Boolean);

        const seen = new Set<string>();
        const cities: CitySnapshot[] = [];
        for (const obs of picks) {
          if (seen.has(obs.city)) continue;
          seen.add(obs.city);
          const w = weatherByCity.get(obs.city.toLowerCase());
          cities.push({
            city: obs.city,
            state: obs.state ?? '',
            aqi: Math.round(obs.aqi),
            pm25: obs.pm25 != null ? Math.round(obs.pm25) : null,
            temperature: w?.temperature != null ? Math.round(w.temperature) : null,
            windSpeed: w?.wind_speed != null ? Math.round(w.wind_speed) : null,
          });
        }

        const next: StageSnapshot = {
          medianAqi,
          maxAqi: Math.round(top?.aqi ?? 268),
          maxCity: top?.city ?? 'Delhi',
          avgTemp,
          avgWind,
          stationCount: aqis.length,
          cities: cities.length ? cities : FALLBACK_SNAPSHOT.cities,
          isDemo: aqiRes.isDemo || weatherRes.isDemo,
          cachedAt: Date.now(),
        };
        setSnapshot(next);
        writeCache(next);
      })
      .catch(() => {
        // Keep fallback
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (reduced) {
      setExpand(1);
      return;
    }

    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      // Smoothly expand from inset card to full-bleed over the sticky pin scroll
      const raw = Math.max(0, Math.min(1, (-rect.top + vh * 0.35) / (vh * 0.65)));
      setExpand(easeInOut3(raw));
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reduced]);

  const insetX = useMemo(() => Number(((1 - expand) * 7.5).toFixed(2)), [expand]);
  const insetY = useMemo(() => Number(((1 - expand) * 10).toFixed(2)), [expand]);
  const radiusPx = useMemo(() => Math.round((1 - expand) * 24), [expand]);
  const medianCat = useMemo(() => getAqiCategory(snapshot.medianAqi), [snapshot.medianAqi]);
  const maxCat = useMemo(() => getAqiCategory(snapshot.maxAqi), [snapshot.maxAqi]);

  return (
    <section
      ref={trackRef}
      className="relative bg-[#050B18] text-[#F8FAFC] lg:h-[155svh]"
      aria-label="Live atmospheric telemetry stage"
    >
      <div className="lg:sticky lg:top-0 lg:h-[100svh] flex items-center justify-center py-14 lg:py-0 overflow-hidden">
        <div
          className="w-full max-w-[1440px] mx-auto px-4 sm:px-6"
          style={{
            clipPath: `inset(${insetY}% ${insetX}% round ${radiusPx}px)`,
          }}
        >
          <div
            className="relative overflow-hidden bg-[#0B1222] shadow-2xl"
            style={{
              border: '1px solid rgba(56, 189, 248, 0.25)',
              borderRadius: `${radiusPx}px`,
            }}
          >
            {/* Top bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-800/80 bg-[#0F182B]/75">
              <div className="flex items-center gap-2.5">
                <Radio className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <span className="text-xs font-mono uppercase tracking-[0.18em] text-sky-200">
                  Subcontinental Telemetry Stage · CPCB &amp; Open-Meteo
                </span>
              </div>
              <div className="flex items-center gap-3">
                {snapshot.isDemo ? (
                  <DemoBadge show label="Representative demo" />
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                    LIVE · OPEN-METEO
                  </span>
                )}
              </div>
            </div>

            {/* Aggregate network telemetry row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-800/80 border-b border-slate-800/80">
              <div className="p-6">
                <div className="flex items-center justify-between text-slate-400 mb-2.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider">Median AQI</span>
                  <Activity className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                </div>
                <p className="metric-value text-3xl sm:text-4xl font-bold text-[#F8FAFC]">{snapshot.medianAqi}</p>
                <p className="mt-2 text-xs font-medium" style={{ color: medianCat.color }}>
                  {medianCat.label} · {snapshot.stationCount} stations
                </p>
              </div>

              <div className="p-6">
                <div className="flex items-center justify-between text-slate-400 mb-2.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider">Peak Station</span>
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: maxCat.color }}
                    aria-hidden="true"
                  />
                </div>
                <p className="metric-value text-3xl sm:text-4xl font-bold text-[#F8FAFC]">{snapshot.maxAqi}</p>
                <p className="mt-2 text-xs text-slate-300">
                  {snapshot.maxCity} · <span style={{ color: maxCat.color }}>{maxCat.label}</span>
                </p>
              </div>

              <div className="p-6">
                <div className="flex items-center justify-between text-slate-400 mb-2.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider">Mean Surface Temp</span>
                  <Thermometer className="w-4 h-4 text-amber-400" aria-hidden="true" />
                </div>
                <p className="metric-value text-3xl sm:text-4xl font-bold text-[#F8FAFC]">{snapshot.avgTemp}°C</p>
                <p className="mt-2 text-xs text-slate-400">Hourly Open-Meteo weather grid</p>
              </div>

              <div className="p-6">
                <div className="flex items-center justify-between text-slate-400 mb-2.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider">Mean Wind Speed</span>
                  <Wind className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                </div>
                <p className="metric-value text-3xl sm:text-4xl font-bold text-[#F8FAFC]">{snapshot.avgWind} km/h</p>
                <p className="mt-2 text-xs text-slate-400">Dispersion vector baseline</p>
              </div>
            </div>

            {/* Live City CPCB AQI Cards */}
            <div className="p-6 bg-[#080F1E]/60">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-slate-400">
                  Station Snapshot · CPCB AQI &amp; Meteorology
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {snapshot.cities.map((c) => {
                  const cat = getAqiCategory(c.aqi);
                  return (
                    <div
                      key={c.city}
                      className="p-4 rounded-xl bg-[#0F182B] border border-slate-800/90 hover:border-sky-400/35 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-semibold text-[#F8FAFC] truncate">{c.city}</span>
                        <span
                          className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border"
                          style={{
                            color: cat.color,
                            borderColor: `${cat.color}40`,
                            backgroundColor: `${cat.color}14`,
                          }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cat.color }} />
                          {cat.label}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between mt-3">
                        <span className="metric-value text-2xl font-bold text-[#F8FAFC]">{c.aqi}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {c.temperature != null ? `${c.temperature}°C` : '—'} ·{' '}
                          {c.windSpeed != null ? `${c.windSpeed} km/h` : '—'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Provenance & CTA footer */}
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-t border-slate-800/80 bg-[#080F1E]">
              <p className="text-xs text-slate-400 max-w-2xl">
                Air quality &amp; weather ingest hourly from Open-Meteo modeled feeds across 40 Indian cities. Methane CH₄ columns fall back to representative baselines where satellite passes are null.
              </p>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#04101F] text-xs font-semibold transition-colors"
              >
                Launch full dashboard <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
