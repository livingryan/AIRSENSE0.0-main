import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { aqiService } from '@/services/aqiService';
import { getAqiCategory } from '@/data/indiaData';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { WebGLGate } from '@/components/landing/WebGLGate';

const AsteroidBeltPlanet = lazy(() => import('@/components/ui/AsteroidBeltPlanet'));

interface HeroTelemetry {
  medianAqi: number;
  stationCount: number;
  isDemo: boolean;
}

const DEFAULT_TELEMETRY: HeroTelemetry = {
  medianAqi: 142,
  stationCount: 40,
  isDemo: true,
};

function HeroPosterFallback() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 bg-[#030712]"
      style={{
        background:
          'radial-gradient(circle at 61% 43%, rgba(122,158,194,0.26), rgba(122,158,194,0.08) 16%, transparent 32%),' +
          'radial-gradient(38% 12% at 64% 48%, rgba(3,105,161,0.18), transparent 72%),' +
          'linear-gradient(180deg, #030712 0%, #060D1C 100%)',
      }}
    />
  );
}

/**
 * Minimalist 100svh WebGL hero running AsteroidBeltPlanet in deep midnight blue.
 */
export function HeroSection() {
  const { user } = useAuth();
  const [telemetry, setTelemetry] = useState<HeroTelemetry>(DEFAULT_TELEMETRY);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      active = false;
    }, 4000);

    aqiService
      .getAqiObservations()
      .then((res) => {
        if (!active || !res.data.length) return;
        const sorted = [...res.data].map((d) => d.aqi).sort((a, b) => a - b);
        const medianAqi = Math.round(sorted[Math.floor(sorted.length / 2)] ?? DEFAULT_TELEMETRY.medianAqi);
        setTelemetry({
          medianAqi,
          stationCount: res.data.length,
          isDemo: res.isDemo,
        });
      })
      .catch(() => {
        // Silent fallback
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const category = useMemo(() => getAqiCategory(telemetry.medianAqi), [telemetry.medianAqi]);

  const planetParams = useMemo(
    () => ({
      ink: '#BAE6FD',
      background: '#050B18',
      center: [0.64, 0.48] as [number, number],
      size: 0.94,
      craters: 0.42,
      rockSize: 0.65,
      dust: 1.75,
      haze: 1.5,
      stipple: 'dither' as const,
      levels: 5,
    }),
    [],
  );

  return (
    <div className="relative w-full min-h-[100svh] bg-[#050B18] text-[#F8FAFC] overflow-hidden">
      <h1 className="sr-only">AirSense — Atmospheric Telemetry</h1>

      <WebGLGate
        className="w-full h-[100svh] min-h-[640px]"
        fallback={<HeroPosterFallback />}
      >
        <Suspense fallback={<HeroPosterFallback />}>
          <AsteroidBeltPlanet
            height="100svh"
            className="min-h-[640px]"
            params={planetParams}
            interactive
            shatter
            reform={9000}
            aria-label="Interactive orbital atmospheric particle belt representing India monitoring network telemetry"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 68% 85% at 18% 58%, rgba(3,7,18,0.86) 0%, rgba(3,7,18,0.4) 55%, transparent 100%)',
              }}
            />

            <div className="relative z-10 max-w-6xl mx-auto h-full px-4 sm:px-6 flex flex-col justify-end pb-14 sm:pb-16 pt-24 pointer-events-none">
              <div className="max-w-xl">
                {/* Minimal telemetry chip */}
                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-[#070D1A]/90 border border-slate-700/60 backdrop-blur-md text-[11px] font-mono uppercase tracking-[0.16em] text-slate-300 mb-6 pointer-events-auto">
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: telemetry.isDemo ? category.color : '#10B981' }}
                    aria-hidden="true"
                  />
                  <span>{telemetry.stationCount} CITIES · MEDIAN AQI {telemetry.medianAqi}</span>
                  {telemetry.isDemo && <DemoBadge show label="Demo" />}
                </div>

                {/* Shatterable display headline */}
                <p
                  aria-hidden="true"
                  data-shatter
                  className="font-display text-[52px] sm:text-[78px] lg:text-[92px] leading-[0.92] font-bold tracking-tightest text-slate-100"
                >
                  AIRSENSE
                </p>
                <p
                  aria-hidden="true"
                  data-shatter
                  className="mt-3 font-display text-[20px] sm:text-[28px] leading-[1.15] font-medium tracking-tight text-slate-400"
                >
                  Atmospheric Telemetry.
                </p>

                <div className="flex flex-wrap items-center gap-3 mt-7 pointer-events-auto">
                  <Link
                    to={user ? '/dashboard' : '/login'}
                    className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0369A1] hover:bg-[#0284C7] text-white font-semibold text-sm transition-colors shadow-lg shadow-sky-950/50"
                  >
                    <span>Open dashboard</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                  <a
                    href="#features"
                    className="inline-flex items-center px-4 py-2.5 rounded-xl bg-[#070D1A]/90 hover:bg-[#0E182B] text-slate-300 border border-slate-800 text-sm transition-colors"
                  >
                    Modules
                  </a>
                </div>

                <p className="mt-7 text-[10px] font-mono uppercase tracking-[0.22em] text-slate-500">
                  Drag to tilt · Throw a particle
                </p>
              </div>

              {/* Minimal scroll cue */}
              <div
                aria-hidden="true"
                className="hidden sm:flex flex-col items-center gap-1.5 absolute bottom-6 left-1/2 -translate-x-1/2 text-[9px] font-mono uppercase tracking-[0.22em] text-slate-500"
              >
                <svg width="24" height="42" viewBox="0 0 24 42">
                  <line
                    x1="12"
                    y1="0"
                    x2="12"
                    y2="24"
                    stroke="#0284C7"
                    strokeOpacity="0.65"
                    strokeWidth="1.5"
                    strokeDasharray="2 4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 24 C18 27 20 34 15 38 C12 40 7 39 5 35 C3 30 6 26 12 24 Z"
                    fill="#0284C7"
                    fillOpacity="0.85"
                  />
                </svg>
                <span>Scroll</span>
              </div>
            </div>
          </AsteroidBeltPlanet>
        </Suspense>
      </WebGLGate>
    </div>
  );
}
