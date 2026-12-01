import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  CloudSun,
  FileText,
  Flame,
  Radar,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { AtmosphericMetaballCanvas } from '@/components/landing/AtmosphericMetaballCanvas';

const PLATFORM_ROUTES = [
  { to: '/map', code: '01', title: 'Methane Hotspots', sub: 'Spatial CH₄ plume map', icon: Flame },
  { to: '/aqi', code: '02', title: 'CPCB Air Quality', sub: 'PM2.5, PM10 & gas index', icon: Activity },
  { to: '/weather', code: '03', title: 'Meteorology', sub: 'Hourly wind & temp grid', icon: CloudSun },
  { to: '/source-analysis', code: '04', title: 'Source Analysis', sub: 'Sectoral attribution', icon: Radar },
  { to: '/predictions', code: '05', title: 'Risk Predictions', sub: '72-hour forecasts', icon: TrendingUp },
  { to: '/reports', code: '06', title: 'Automated Reports', sub: 'Print-ready PDF & CSV', icon: FileText },
];

/**
 * 6-card capability grid layered over the cyan/emerald WebGL metaball backdrop.
 */
export function PlatformGrid() {
  const { user } = useAuth();

  return (
    <section
      id="features"
      className="relative py-20 bg-[#050B18] text-[#F8FAFC] overflow-hidden border-t border-slate-800/70"
    >
      <AtmosphericMetaballCanvas />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#38BDF8] mb-2">
              Modules
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Six surfaces. One data store.
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PLATFORM_ROUTES.map((item) => {
            const Icon = item.icon;
            const target = user ? item.to : '/login';
            return (
              <Link
                key={item.to}
                to={target}
                className="group relative flex flex-col justify-between p-5 rounded-xl bg-[#0B1222]/85 hover:bg-[#0F182B]/95 border border-slate-800 hover:border-sky-400/45 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="p-2 rounded-lg bg-[#0F182B] border border-slate-800 text-[#38BDF8]">
                    <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] tracking-[0.18em] text-slate-400 group-hover:text-[#38BDF8] transition-colors">
                    {item.code}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-[#F8FAFC] flex items-center justify-between gap-2">
                    <span>{item.title}</span>
                    <ArrowUpRight
                      className="w-4 h-4 text-slate-500 group-hover:text-[#38BDF8] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">{item.sub}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
