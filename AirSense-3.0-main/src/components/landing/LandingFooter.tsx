import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Clean `#050B18` executive dark footer with Open-Meteo / CPCB provenance.
 */
export function LandingFooter() {
  const { user } = useAuth();

  return (
    <footer className="relative bg-[#050B18] text-[#F8FAFC] border-t border-slate-800/80 overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10">
        <div aria-hidden="true" className="py-8 sm:py-12 text-center select-none overflow-hidden">
          <p className="font-display font-extrabold uppercase tracking-[-0.045em] leading-[0.85] text-[clamp(48px,12vw,160px)] text-transparent bg-clip-text bg-gradient-to-b from-[#BAE6FD]/85 via-sky-500/35 to-transparent">
            AIRSENSE
          </p>
        </div>

        <div className="pt-6 border-t border-slate-800/70 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 text-xs text-slate-400">
          <p className="font-mono text-[11px] text-slate-400">
            Open-Meteo modeled air quality &amp; weather · CPCB AQI index
          </p>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5">
            <Link to={user ? '/dashboard' : '/login'} className="hover:text-[#38BDF8] transition-colors">
              Dashboard
            </Link>
            <a href="#features" className="hover:text-[#38BDF8] transition-colors">
              Modules
            </a>
            <Link to="/experience" className="hover:text-[#38BDF8] transition-colors">
              3D Experience
            </Link>
            <Link to="/login" className="hover:text-[#38BDF8] transition-colors">
              Sign In
            </Link>
            <Link to="/signup" className="hover:text-[#38BDF8] transition-colors">
              Create Account
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
