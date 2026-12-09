import { COPY } from '@/config/copy';
import type { Alert } from '@/intelligence';
import { HoloPanel } from './HoloPanel';

const SEV_TONE: Record<string, string> = {
  advisory: '#8A6100',
  warning: '#C75A00',
  severe: '#C62828',
  emergency: '#8E1B1B',
};

export function AlertConsole({
  alerts,
  onAcknowledge,
}: {
  alerts: Alert[];
  onAcknowledge?: (id: string) => void;
}) {
  return (
    <HoloPanel label="Alert engine" title={COPY.alerts.title} status={alerts.length ? 'live' : 'idle'}>
      <p className="al-sub">{COPY.alerts.sub}</p>

      {alerts.length === 0 ? (
        <p className="al-empty">{COPY.alerts.emptyState}</p>
      ) : (
        <ul className="al-list">
          {alerts.map((alert) => (
            <li key={alert.id} className="al-item">
              <span className="al-bar" style={{ background: SEV_TONE[alert.severity] }} />
              <div className="al-body">
                <div className="al-top">
                  <span className="al-sev" style={{ color: SEV_TONE[alert.severity] }}>
                    {alert.severity}
                  </span>
                  <span className="al-kind">{alert.kind.replace('-', ' ')}</span>
                </div>
                <strong className="al-title">{alert.title}</strong>
                <p className="al-detail">{alert.detail}</p>
                <p className="al-guide">{alert.guidance}</p>
                {onAcknowledge ? (
                  <button className="al-ack" type="button" onClick={() => onAcknowledge(alert.id)}>
                    {COPY.alerts.ackLabel}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </HoloPanel>
  );
}
