import { COPY } from '@/config/copy';
import type { RiskForecast } from '@/intelligence';
import { HoloPanel } from './HoloPanel';

function toneForAqi(aqi: number): string {
  if (aqi <= 50) return '#2E7D32';
  if (aqi <= 100) return '#7A8F2A';
  if (aqi <= 200) return '#C9A227';
  if (aqi <= 300) return '#C75A00';
  if (aqi <= 400) return '#B3322C';
  return '#7A1414';
}

export function RiskForecastStrip({ data }: { data: RiskForecast | null }) {
  if (!data) {
    return (
      <HoloPanel label="7-day risk projection" status="idle">
        <p className="rf-empty">Awaiting history and weather forecast.</p>
      </HoloPanel>
    );
  }

  const max = Math.max(...data.days.map((d) => d.high), 100);

  return (
    <HoloPanel label="7-day risk projection" title={COPY.forecast.title} status="live">
      <p className="rf-sub">{COPY.forecast.sub}</p>

      <div className={`rf-trend rf-${data.trend}`}>
        <span className="t-label">Trend</span> {data.summary}
      </div>

      <div className="rf-chart" role="img" aria-label="Seven-day AQI forecast with confidence band">
        {data.days.map((d) => {
          const height = (d.aqi / max) * 100;
          const bandHeight = ((d.high - d.low) / max) * 100;
          const bandBottom = (d.low / max) * 100;

          return (
            <div key={d.dayOffset} className="rf-col">
              <div className="rf-track">
                <span
                  className="rf-band"
                  style={{ bottom: `${bandBottom}%`, height: `${bandHeight}%` }}
                />
                <span
                  className="rf-bar"
                  style={{ height: `${height}%`, background: toneForAqi(d.aqi) }}
                />
                <span className="rf-val font-mono" style={{ bottom: `${height}%` }}>
                  {d.aqi}
                </span>
              </div>
              <span className="rf-day">{d.dayOffset === 0 ? COPY.forecast.todayLabel : `+${d.dayOffset}`}</span>
              <span className="rf-vent font-mono" title={COPY.forecast.ventLabel}>
                v{d.ventilationIndex}
              </span>
            </div>
          );
        })}
      </div>

      <div className="rf-peak">
        <span className="t-label">Peak</span> Day {data.peakDay.dayOffset} · AQI {data.peakDay.aqi} ({data.peakDay.band}) · {data.peakDay.driver}
      </div>
    </HoloPanel>
  );
}
