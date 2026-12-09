interface Metric {
  label: string;
  value: string | number;
  suffix?: string;
}

export function MissionTelemetryRail({ metrics }: { metrics: Metric[] }) {
  return (
    <div className="mission-rail" aria-label="Mission telemetry">
      {metrics.map((metric) => (
        <div className="mission-rail-card" key={metric.label}>
          <span className="mission-rail-k">{metric.label}</span>
          <span className="mission-rail-v">
            {metric.value}
            {metric.suffix ? <small>{metric.suffix}</small> : null}
          </span>
        </div>
      ))}
    </div>
  );
}
