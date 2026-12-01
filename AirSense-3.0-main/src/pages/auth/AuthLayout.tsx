import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AirSenseLogo, AirSenseMark } from '@/components/brand/AirSenseMark';
import { RISK_COLORS } from '@/data/indiaData';

export function AuthLayout({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: string }) {
  return (
    <div className="min-h-screen flex bg-[var(--color-bg)]">
      {/* Brand panel — Midnight Navy 60/30/10 editorial left stage */}
      <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden flex-col justify-between p-10 xl:p-14 bg-[#1B1E4A] text-[#F2F1EC] border-r border-[#AFAEA2]/25">
        {/* Crisp architectural iso-grid */}
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'linear-gradient(rgba(234,233,226,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(234,233,226,0.055) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        <Link to="/" className="relative inline-flex items-center gap-2.5 w-fit group">
          <span className="grid place-items-center w-8 h-8 rounded-[5px] bg-[#D21319] text-white transition-transform group-hover:scale-[1.03]">
            <AirSenseMark className="w-[18px] h-[18px]" />
          </span>
          <span className="flex items-baseline gap-2">
            <span className="font-sans font-semibold tracking-[0.14em] uppercase text-[12px]">AirSense</span>
            <span className="mono-label uppercase text-[#AFAEA2]">India</span>
          </span>
        </Link>

        <div className="relative max-w-md">
          <h2 className="font-display text-[34px] leading-[1.12] font-medium tracking-tight mb-4 text-[#F2F1EC]">
            The air over India,{' '}
            <span className="italic text-[#FF8A8E]">measured clearly.</span>
          </h2>
          <p className="text-[14px] leading-relaxed text-[#D7D6CE]">
            Methane hotspots, air quality stations and boundary weather across forty cities — monitored
            continuously with explicit source provenance.
          </p>

          {/* Live network line */}
          <dl className="grid grid-cols-3 gap-px mt-10 rounded-[5px] overflow-hidden border border-[#AFAEA2]/25">
            {[
              { label: 'Sites', value: '24' },
              { label: 'Cities', value: '40' },
              { label: 'Stations', value: '20' },
            ].map((s) => (
              <div key={s.label} className="bg-white/[0.04] px-4 py-3">
                <dd className="metric-value text-[18px] leading-none text-[#F2F1EC]">{s.value}</dd>
                <dt className="mono-label uppercase text-[#AFAEA2] mt-1.5">{s.label}</dt>
              </div>
            ))}
          </dl>
        </div>

        {/* Severity legend footer */}
        <p className="relative mono-label uppercase text-[#AFAEA2] flex items-center gap-3">
          Risk scale
          {(['low', 'moderate', 'high', 'critical'] as const).map((lv) => (
            <span key={lv} className="inline-flex items-center gap-1 normal-case text-[#D7C7B8]">
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: RISK_COLORS[lv] }} />
              {lv}
            </span>
          ))}
        </p>
      </div>

      {/* Form panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden flex items-center gap-2.5 mb-10">
            <AirSenseLogo size="sm" />
          </div>
          <h1 className="text-[21px] font-semibold tracking-[-0.02em]">{title}</h1>
          <p className="text-[13.5px] text-secondary mt-1.5 mb-8 leading-relaxed">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
