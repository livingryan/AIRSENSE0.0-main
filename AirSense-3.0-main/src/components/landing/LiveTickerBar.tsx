import { useMemo } from 'react';
import { Marquee } from '@/components/fx/Marquee';
import { INDIA_CITIES, aqiBand } from '@/data/indiaCities';

interface LiveTickerBarProps {
  /** Pass live readings when available: { delhi: 318, mumbai: 164, ... } */
  liveAqi?: Record<string, number>;
  speed?: number;
}

export function LiveTickerBar({ liveAqi, speed = 60 }: LiveTickerBarProps) {
  const rows = useMemo(
    () =>
      [...INDIA_CITIES]
        .sort((a, b) => b.seedAqi - a.seedAqi)
        .slice(0, 28)
        .map((c) => ({ ...c, aqi: liveAqi?.[c.id] ?? c.seedAqi })),
    [liveAqi]
  );

  return (
    <div className="ash-ticker" role="complementary" aria-label="Live air quality ticker">
      <span className="ash-ticker-tag">
        <span className="fx-dot" style={{ color: 'var(--fx-accent)' }} />
        {liveAqi ? 'Live' : 'Reference'}
      </span>

      <Marquee speed={speed} gap="2.2rem">
        {rows.map((c) => {
          const band = aqiBand(c.aqi);
          return (
            <span className="ash-ticker-item" key={c.id}>
              <span className="ash-ticker-city">{c.name}</span>
              <span className="ash-ticker-aqi" style={{ color: band.tone }}>{c.aqi}</span>
              <span className="ash-ticker-band">{band.label}</span>
              <span className="ash-ticker-sep">/</span>
            </span>
          );
        })}
      </Marquee>

      <style>{`
.ash-ticker{display:flex;align-items:center;gap:18px;padding:11px clamp(16px,4vw,56px);border-top:1px solid var(--fx-rule);border-bottom:1px solid var(--fx-rule);background:color-mix(in srgb,var(--fx-bg) 90%,var(--fx-fg));overflow:hidden}
.ash-ticker-tag{display:inline-flex;align-items:center;gap:7px;font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;letter-spacing:.14em;text-transform:uppercase;opacity:.75;flex:none}
.ash-ticker-item{display:inline-flex;align-items:center;gap:9px;white-space:nowrap}
.ash-ticker-city{font-size:12.5px;font-weight:500}
.ash-ticker-aqi{font-family:var(--font-mono,ui-monospace,monospace);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}
.ash-ticker-band{font-size:10px;opacity:.5;letter-spacing:.04em}
.ash-ticker-sep{opacity:.22;margin-left:4px}
@media (max-width:640px){.ash-ticker-tag{display:none}}
      `}</style>
    </div>
  );
}
