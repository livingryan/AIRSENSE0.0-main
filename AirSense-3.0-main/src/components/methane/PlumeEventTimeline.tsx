import type { PlumeEvent } from '@/intelligence';

const SEV_TONE: Record<PlumeEvent['severity'], string> = {
  minor: '#8A6100',
  notable: '#C75A00',
  major: '#B3322C',
  critical: '#7A1414',
};

const SHAPE_NOTE: Record<PlumeEvent['shape'], string> = {
  'sharp-release': 'Fast onset, slow decay — consistent with a discrete release.',
  'slow-build': 'Gradual accumulation then rapid clearance — ventilation-limited build-up.',
  plateau: 'Sustained plateau — continuous emission while the plume persisted.',
  ragged: 'Irregular profile — intermittent emission or shifting wind sector.',
};

export function PlumeEventTimeline({ events }: { events: PlumeEvent[] }) {
  if (!events.length) {
    return (
      <p className="pev-empty">
        No discrete plume events in this window. Methane stayed within the local background envelope.
      </p>
    );
  }

  const span = {
    from: Math.min(...events.map((e) => e.startedAt)),
    to: Math.max(...events.map((e) => e.endedAt)),
  };
  const total = Math.max(1, span.to - span.from);

  return (
    <div className="pev">
      <div className="pev-track" role="img" aria-label="Plume events over the observation window">
        {events.map((ev) => (
          <span
            key={ev.id}
            className="pev-blip"
            style={{
              left: `${((ev.startedAt - span.from) / total) * 100}%`,
              width: `${Math.max(1.5, ((ev.endedAt - ev.startedAt) / total) * 100)}%`,
              background: SEV_TONE[ev.severity],
            }}
            title={`${ev.severity} · ${ev.peakAnomaly} ppb peak`}
          />
        ))}
      </div>

      <ul className="pev-list">
        {events.slice(0, 4).map((ev) => (
          <li key={ev.id} className="pev-item">
            <span className="pev-dot" style={{ background: SEV_TONE[ev.severity] }} />
            <div className="pev-body">
              <div className="pev-top">
                <strong className="pev-sev" style={{ color: SEV_TONE[ev.severity] }}>
                  {ev.severity}
                </strong>
                <span className="pev-time font-mono">
                  {new Date(ev.startedAt).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="pev-metrics font-mono">
                <span>{ev.peakAnomaly} ppb peak</span>
                <span>{ev.durationHours}h</span>
                <span>+{ev.riseRatePpbHr}/h rise</span>
                <span>{ev.integratedPpbHours} ppb·h</span>
              </div>
              <p className="pev-shape">{SHAPE_NOTE[ev.shape]}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
