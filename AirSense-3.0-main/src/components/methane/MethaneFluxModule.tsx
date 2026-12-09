import { useState } from 'react';
import { HoloPanel } from '@/components/intel';
import type { FluxPoint, MethaneSample, MetReading } from '@/intelligence';
import { useMethaneIntelligence } from '@/hooks/useMethaneIntelligence';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { DataStateBadge, type DataState } from '@/components/ui/DataStateBadge';
import { FluxRidgeChart } from './FluxRidgeChart';
import { PlumeEventTimeline } from './PlumeEventTimeline';
import { DiurnalClock } from './DiurnalClock';
import { FluxStatCluster } from './FluxStatCluster';

interface Props {
  samples: MethaneSample[] | null;
  met?: MetReading[];
  stationName?: string;
  dataState?: DataState;
  updatedAt?: number;
}

type Tab = 'flux' | 'events' | 'rhythm';

export function MethaneFluxModule({
  samples,
  met = [],
  stationName,
  dataState,
  updatedAt,
}: Props) {
  const { analysis, events } = useMethaneIntelligence(samples, met);
  const [scrub, setScrub] = useState<FluxPoint | null>(null);
  const [tab, setTab] = useState<Tab>('flux');
  const isMobile = useIsMobile();

  if (!analysis) {
    return (
      <HoloPanel label="Methane flux" status="idle">
        {dataState ? (
          <div className="mb-3">
            <DataStateBadge state={dataState} updatedAt={updatedAt} />
          </div>
        ) : null}
        <p className="flux-empty">
          Needs at least six methane samples to decompose background from anomaly. Load a station or import a dataset.
        </p>
      </HoloPanel>
    );
  }

  const header = (
    <>
      <div className="flux-head">
        <div>
          <span className="t-label">Regime</span>
          <strong className={`flux-regime flux-regime--${analysis.regime}`}>
            {analysis.regimeLabel}
          </strong>
          {dataState ? (
            <div className="mt-2">
              <DataStateBadge state={dataState} updatedAt={updatedAt} />
            </div>
          ) : null}
        </div>
        <div className="flux-read font-mono">
          {scrub ? (
            <>
              <span className="flux-read-v">
                {scrub.ppb.toFixed(0)}
                <small>ppb</small>
              </span>
              <span className="flux-read-sub">
                +{scrub.anomaly.toFixed(0)} over background
                {scrub.fluxKgHr !== null ? ` · ~${scrub.fluxKgHr} kg/h` : ''}
              </span>
              <span className="flux-read-t">
                {new Date(scrub.timestamp).toLocaleString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </>
          ) : (
            <>
              <span className="flux-read-v">
                {analysis.peakAnomaly.toFixed(0)}
                <small>ppb</small>
              </span>
              <span className="flux-read-sub">
                peak anomaly · scrub the ridge for detail
              </span>
            </>
          )}
        </div>
      </div>
      <p className="flux-interp">{analysis.interpretation}</p>
    </>
  );

  const tabs: { id: Tab; label: string }[] = [
    { id: 'flux', label: 'Flux ridge' },
    { id: 'events', label: `Events (${events.length})` },
    { id: 'rhythm', label: 'Rhythm' },
  ];

  return (
    <HoloPanel
      label={stationName ? `Methane flux · ${stationName}` : 'Methane flux'}
      title="Methane, decomposed"
      status="live"
      className="flux-panel"
    >
      {header}

      <div className="flux-tabs" role="tablist" aria-label="Methane views">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            className={`flux-tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'flux' && (
        <FluxRidgeChart
          points={analysis.points}
          events={events}
          minHeight={isMobile ? 180 : 240}
          onScrub={setScrub}
        />
      )}

      {tab === 'events' && <PlumeEventTimeline events={events} />}

      {tab === 'rhythm' && (
        <div className="flux-rhythm">
          <DiurnalClock
            bins={analysis.diurnal}
            signature={analysis.diurnalSignature}
            size={isMobile ? 190 : 200}
          />
          <p className="flux-rhythm-note">
            Each wedge is the mean anomaly for that hour across the window. Night hours are shaded.
            A {analysis.diurnalSignature} profile is the strongest structural clue to source type.
          </p>
        </div>
      )}

      <FluxStatCluster a={analysis} />

      <p className="flux-method">
        Background is a rolling 15th percentile, so plumes cannot inflate their own baseline.
        Estimated flux is an order-of-magnitude cross-sectional indicator from concentration anomaly and wind, not a regulatory measurement.
      </p>
    </HoloPanel>
  );
}
