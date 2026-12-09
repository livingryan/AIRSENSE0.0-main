import type { MethaneFluxAnalysis } from '@/intelligence';

export function FluxStatCluster({ a }: { a: MethaneFluxAnalysis }) {
  const stats = [
    { k: 'Regime', v: a.regimeLabel, mono: false },
    { k: 'Mean anomaly', v: `${a.meanAnomaly}`, unit: 'ppb' },
    { k: 'Peak anomaly', v: `${a.peakAnomaly}`, unit: 'ppb' },
    { k: 'Local background', v: `${a.backgroundPpb}`, unit: 'ppb' },
    { k: 'Trend', v: `${a.trendPpbPerDay > 0 ? '+' : ''}${a.trendPpbPerDay}`, unit: 'ppb/d' },
    { k: 'Volatility', v: `${a.volatility}`, unit: 'σ/med' },
    {
      k: 'Est. flux',
      v: a.estimatedFluxKgHr === null ? '-' : `${a.estimatedFluxKgHr}`,
      unit: a.estimatedFluxKgHr === null ? '' : 'kg/h',
    },
    { k: 'Data quality', v: `${Math.round(a.dataQuality * 100)}`, unit: '%' },
  ];

  return (
    <div className="flux-stats">
      {stats.map((s) => (
        <div className="flux-stat" key={s.k}>
          <span className="flux-stat-k t-label">{s.k}</span>
          <span className={`flux-stat-v ${s.mono === false ? '' : 'font-mono'}`}>
            {s.v}
            {s.unit ? <small>{s.unit}</small> : null}
          </span>
        </div>
      ))}
    </div>
  );
}
