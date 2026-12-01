import { useEffect, useState } from 'react';
import { timeAgo } from '@/lib/format';
import { DemoBadge } from '@/components/ui/DemoBadge';

export type FreshnessStatus = 'live' | 'stale' | 'demo' | 'offline';

interface FreshnessStampProps {
  timestamp?: string | number | Date | null;
  label?: string;
  pulse?: boolean;
  status?: FreshnessStatus;
  demoLabel?: string;
}

const STALE_THRESHOLD_MS = 2 * 60 * 60 * 1000;

function resolveStatus(
  explicitStatus: FreshnessStatus | undefined,
  timestamp: string | number | Date | null | undefined,
): FreshnessStatus {
  if (explicitStatus) return explicitStatus;
  if (timestamp === null || timestamp === undefined) return 'offline';
  const ms = new Date(timestamp).getTime();
  if (Number.isNaN(ms)) return 'offline';
  return Date.now() - ms > STALE_THRESHOLD_MS ? 'stale' : 'live';
}

/**
 * Calm data recency & source disclosure without pulsing dot chrome.
 */
export function FreshnessStamp({
  timestamp,
  label = 'Updated',
  status,
  demoLabel,
}: FreshnessStampProps) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const resolvedStatus = resolveStatus(status, timestamp);

  if (resolvedStatus === 'demo') {
    return <DemoBadge show label={demoLabel} />;
  }

  const timeText = timestamp !== null && timestamp !== undefined ? timeAgo(timestamp) : 'Unavailable';

  if (resolvedStatus === 'offline') {
    return (
      <span className="inline-flex items-center text-xs text-muted font-mono">
        Offline · {label}
      </span>
    );
  }

  if (resolvedStatus === 'stale') {
    return (
      <span className="inline-flex items-center text-xs text-[var(--color-moderate-text)] font-mono">
        Stale (&gt;2h) · {label} · {timeText}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center text-xs text-muted font-body">
      {label} · <span className="font-mono ml-1">{timeText}</span>
    </span>
  );
}
