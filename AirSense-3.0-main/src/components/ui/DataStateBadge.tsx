export type DataState = 'live' | 'demo' | 'stale' | 'idle' | 'error';

const LABEL: Record<DataState, string> = {
  live: 'Live',
  demo: 'Reference data',
  stale: 'Delayed',
  idle: 'Awaiting data',
  error: 'Data unavailable',
};

export function DataStateBadge({
  state,
  updatedAt,
}: {
  state: DataState;
  updatedAt?: number;
}) {
  return (
    <span className={`data-state data-state--${state}`}>
      <span className="data-state-dot" aria-hidden="true" />
      {LABEL[state]}
      {updatedAt && state !== 'idle' && state !== 'error' ? (
        <time dateTime={new Date(updatedAt).toISOString()}>
          {new Date(updatedAt).toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </time>
      ) : null}
    </span>
  );
}
