import { COPY } from '@/config/copy';
import type { SourceApportionment } from '@/intelligence';
import { HoloPanel } from './HoloPanel';

const SOURCE_TONE: Record<string, string> = {
  'coal-mining': '#6B3B2E',
  industrial: '#8E5A2B',
  transport: '#B3322C',
  agriculture: '#8A6100',
  livestock: '#6E6A2E',
  landfill: '#4A5B3A',
  wastewater: '#3A5B5A',
  'wetlands': '#2E6E5A',
  'oil-gas': '#5A3A6E',
};

export function SourceApportionmentPanel({ data }: { data: SourceApportionment | null }) {
  if (!data) {
    return (
      <HoloPanel label="Source apportionment" status="idle">
        <p className="sap-empty">Select a station to compute source apportionment.</p>
      </HoloPanel>
    );
  }

  return (
    <HoloPanel label="Source apportionment" title={COPY.source.title} status="live">
      <p className="sap-sub">{COPY.source.sub}</p>

      <div className="sap-headline">
        <div>
          <span className="t-label">{COPY.source.dominantLabel}</span>
          <strong className="sap-dominant">{COPY.sourceLabels[data.dominant.source]}</strong>
        </div>
        <div className="sap-conf">
          <span className="t-label">{COPY.source.confidenceLabel}</span>
          <span className="sap-conf-val font-mono">
            {Math.round(data.overallConfidence * 100)}%
          </span>
        </div>
      </div>

      <div className="sap-bar" role="img" aria-label="Source contribution shares">
        {data.contributions.map((c) => (
          <span
            key={c.source}
            className="sap-seg"
            style={{
              width: `${c.share * 100}%`,
              background: SOURCE_TONE[c.source] ?? 'var(--ash-fg, var(--color-text))',
            }}
            title={`${COPY.sourceLabels[c.source]} ${(c.share * 100).toFixed(0)}%`}
          />
        ))}
      </div>

      <ul className="sap-list">
        {data.contributions.slice(0, 5).map((c) => (
          <li key={c.source} className="sap-row">
            <span
              className="sap-swatch"
              style={{ background: SOURCE_TONE[c.source] ?? 'var(--ash-fg, var(--color-text))' }}
            />
            <span className="sap-name">{COPY.sourceLabels[c.source]}</span>
            <span className="sap-share font-mono">{(c.share * 100).toFixed(0)}%</span>
            {c.evidence[0] ? <span className="sap-ev">{c.evidence[0]}</span> : null}
          </li>
        ))}
      </ul>

      <p className="sap-note">{data.note}</p>
    </HoloPanel>
  );
}
