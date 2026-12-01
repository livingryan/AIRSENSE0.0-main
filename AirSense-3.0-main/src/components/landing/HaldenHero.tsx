import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { aqiService } from '@/services/aqiService';
import { getAqiCategory } from '@/data/indiaData';
import { AirSenseMark } from '@/components/brand/AirSenseMark';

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

// Aerial skyscape & atmospheric cloud horizon (Unsplash, verified 200 OK)
const ATMOSPHERE_PHOTO =
  'https://images.unsplash.com/photo-1500772579163-e0dd8b0efc48?auto=format&fit=crop&w=1800&q=85';

/**
 * Alpine Sky & Midnight Navy hero modeled directly on the Halden editorial
 * layout: sky-blue gradient, #0B162E typography, soft radial halo framing
 * realistic atmospheric photography, and a curved white horizon bar.
 */
export function HaldenHero() {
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
        const medianAqi = Math.round(
          sorted[Math.floor(sorted.length / 2)] ?? DEFAULT_TELEMETRY.medianAqi,
        );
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

  const category = getAqiCategory(telemetry.medianAqi);

  return (
    <section
      className="relative w-full min-h-[100svh] flex flex-col justify-between overflow-hidden text-[#0B162E]"
      style={{
        background: 'linear-gradient(180deg, #4E96E3 0%, #69ABEE 56%, #95C6F7 100%)',
      }}
    >
      {/* Top Bar */}
      <header className="relative z-20 max-w-6xl w-full mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4">
        <Link to="/" className="inline-flex items-center gap-2.5 text-[#0B162E]">
          <AirSenseMark className="w-6 h-6 text-[#0B162E]" />
          <span className="font-display font-bold tracking-[0.06em] text-sm sm:text-base uppercase">
            AIRSENSE
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-8 text-[13px] font-medium text-[#0B162E]/85">
          <a href="#telemetry" className="hover:text-[#0B162E] transition-colors">
            Telemetry
          </a>
          <a href="#how" className="hover:text-[#0B162E] transition-colors">
            Pipeline
          </a>
          <a href="#features" className="hover:text-[#0B162E] transition-colors">
            Modules
          </a>
          <Link to="/experience" className="hover:text-[#0B162E] transition-colors">
            Experience
          </Link>
        </nav>

        <div className="flex items-center gap-4">
          {!user && (
            <Link
              to="/login"
              className="text-[13px] font-medium text-[#0B162E]/85 hover:text-[#0B162E] transition-colors"
            >
              Log in
            </Link>
          )}
          <Link
            to={user ? '/dashboard' : '/login'}
            className="inline-flex items-center px-5 py-2 rounded-full bg-[#0B162E] hover:bg-[#162952] text-white text-[13px] font-semibold transition-colors shadow-sm"
          >
            {user ? 'Dashboard' : 'Launch'}
          </Link>
        </div>
      </header>

      {/* Main Split Content */}
      <div className="relative z-10 max-w-6xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
        {/* Left Editorial Lockup */}
        <div className="lg:col-span-6">
          <h1 className="font-display font-black tracking-[-0.045em] leading-[0.9] text-[#0B162E] text-[clamp(3.75rem,8.5vw,6.8rem)]">
            Clearer
            <br />
            skies.
          </h1>

          <p className="mt-6 text-[15px] sm:text-[17px] leading-relaxed text-[#0B162E]/85 max-w-sm font-medium">
            Live atmospheric telemetry across forty Indian cities. Air quality, weather, and methane risk in one place.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-6">
            <Link
              to={user ? '/dashboard' : '/login'}
              className="group inline-flex items-center gap-2.5 px-6 py-3 rounded-full border-[1.5px] border-[#0B162E] text-[#0B162E] hover:bg-[#0B162E] hover:text-white font-semibold text-sm transition-colors"
            >
              <span>Open dashboard</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <a
              href="#features"
              className="text-sm font-semibold text-[#0B162E] underline underline-offset-4 decoration-[#0B162E]/50 hover:decoration-[#0B162E] transition-colors"
            >
              See the modules
            </a>
          </div>
        </div>

        {/* Right Atmospheric Halo + Seamless Aerial Skyscape Photo */}
        <div className="lg:col-span-6 relative flex items-center justify-center">
          <div className="relative w-full max-w-[560px] aspect-[4/3] flex items-center justify-center">
            {/* Soft radial sun/atmosphere halo */}
            <div
              aria-hidden="true"
              className="absolute -inset-10 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.20) 48%, transparent 72%)',
              }}
            />
            {/* Seamless radial-masked aerial cloudscape blending into the sky gradient */}
            <div
              className="relative w-full h-full overflow-hidden rounded-3xl"
              style={{
                maskImage: 'radial-gradient(ellipse 84% 80% at 54% 48%, black 38%, transparent 94%)',
                WebkitMaskImage: 'radial-gradient(ellipse 84% 80% at 54% 48%, black 38%, transparent 94%)',
              }}
            >
              <img
                src={ATMOSPHERE_PHOTO}
                alt="Aerial view of atmospheric clouds and blue sky horizon"
                className="w-full h-full object-cover object-center contrast-[1.04] brightness-[1.02]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-tr from-[#4E96E3]/25 via-transparent to-white/10"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Curved White Horizon Bar */}
      <div className="relative z-10 w-full bg-white text-[#0B162E]">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          className="block w-full h-10 sm:h-14 -mt-9 sm:-mt-13"
        >
          <path
            d="M0,46 C360,8 1080,74 1440,26 L1440,80 L0,80 Z"
            fill="#FFFFFF"
          />
        </svg>

        <div className="max-w-6xl mx-auto px-5 sm:px-8 pb-6 pt-1 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs font-mono font-medium text-[#0B162E]/85">
          <span className="inline-flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: category.color }}
              aria-hidden="true"
            />
            {telemetry.stationCount} cities monitored
          </span>
          <span>Median AQI {telemetry.medianAqi} ({category.label})</span>
          <span>{telemetry.isDemo ? 'Representative snapshot' : 'Open-Meteo hourly live'}</span>
        </div>
      </div>
    </section>
  );
}
