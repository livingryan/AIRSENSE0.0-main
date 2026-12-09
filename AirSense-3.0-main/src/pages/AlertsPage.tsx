import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ChevronDown, Mail, MailOpen } from 'lucide-react';
import { alertService } from '@/services/alertService';
import { aqiService } from '@/services/aqiService';
import { weatherService } from '@/services/weatherService';
import { methaneService } from '@/services/methaneService';
import type { AqiObservation, EnvironmentalAlert, Hotspot, WeatherObservation } from '@/types';
import { SEVERITY_COLORS } from '@/data/indiaData';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PageHeader, MetaLine } from '@/components/ui/PageHeader';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { Panel } from '@/components/ui/Panel';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SeverityBadge } from '@/components/ui/Badges';
import { timeAgo } from '@/lib/format';
import { usePageTitle } from '@/hooks/usePageTitle';
import { AlertConsole } from '@/components/intel';
import { useAlerts } from '@/hooks/useIntelligence';
import { analyseSource, type RuleContext } from '@/intelligence';
import {
  findCityContext,
  sourceTypeToClass,
  toAirReading,
  toMetReading,
} from '@/lib/intelligenceAdapters';

const FILTERS = ['all', 'critical', 'high', 'medium', 'low'] as const;
type Filter = (typeof FILTERS)[number];
type SortMode = 'recent' | 'severity';

const SEVERITY_RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

export function AlertsPage() {
  usePageTitle('Alerts');
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<EnvironmentalAlert[]>([]);
  const [aqiObservations, setAqiObservations] = useState<AqiObservation[]>([]);
  const [weatherObservations, setWeatherObservations] = useState<WeatherObservation[]>([]);
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [ackedIntelIds, setAckedIntelIds] = useState<string[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortMode>('recent');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [readOverrides, setReadOverrides] = useState<Record<string, boolean>>({});

  useEffect(() => {
    async function load() {
      const [res, aqiRes, wxRes, hsRes] = await Promise.all([
        alertService.getAlerts(),
        aqiService.getAqiObservations(),
        weatherService.getWeatherObservations(),
        methaneService.getHotspots(),
      ]);
      setAlerts(res.data);
      setAqiObservations(aqiRes.data);
      setWeatherObservations(wxRes.data);
      setHotspots(hsRes.data);
      setIsDemo(res.isDemo);
      setLoading(false);
    }
    load();
  }, []);

  const ruleContexts = useMemo<RuleContext[]>(() => {
    return aqiObservations.slice(0, 12).flatMap((obs) => {
      const cityCtx = findCityContext(obs.city, obs.state, obs.latitude, obs.longitude);
      const matchedHotspot = hotspots.find(
        (h) =>
          (obs.state && h.state === obs.state) ||
          h.name.toLowerCase().includes(obs.city.toLowerCase()),
      );
      const reading = toAirReading(obs, matchedHotspot);
      if (!reading) return [];
      const matchedWx = weatherObservations.find(
        (w) =>
          w.city.toLowerCase() === obs.city.toLowerCase() ||
          (obs.state && w.state === obs.state),
      );
      const met = toMetReading(matchedWx);
      const source = met
        ? analyseSource(reading, met, {
            dominantSource:
              sourceTypeToClass(matchedHotspot?.probable_source) ?? cityCtx?.dominantSource,
          })
        : undefined;
      return [
        {
          cityId: cityCtx?.id ?? obs.city.toLowerCase().replace(/\s+/g, '-'),
          cityName: obs.city,
          current: reading,
          source,
          now: reading.timestamp,
        },
      ];
    });
  }, [aqiObservations, weatherObservations, hotspots]);

  const computedAlerts = useAlerts(ruleContexts);
  const visibleIntelAlerts = useMemo(
    () => computedAlerts.filter((a) => !ackedIntelIds.includes(a.id)),
    [computedAlerts, ackedIntelIds],
  );

  const effectiveRead = (alert: EnvironmentalAlert) => readOverrides[alert.id] ?? alert.is_read;

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: alerts.length };
    for (const s of ['critical', 'high', 'medium', 'low']) {
      c[s] = alerts.filter((a) => a.severity === s).length;
    }
    return c;
  }, [alerts]);

  const visible = useMemo(() => {
    const filtered = filter === 'all' ? alerts : alerts.filter((a) => a.severity === filter);
    const sorted = [...filtered];
    if (sort === 'severity') {
      sorted.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
    } else {
      sorted.sort((a, b) => new Date(b.triggered_at).getTime() - new Date(a.triggered_at).getTime());
    }
    return sorted;
  }, [alerts, filter, sort]);

  const unreadCount = alerts.filter((a) => !effectiveRead(a)).length;

  const toggleRead = async (alert: EnvironmentalAlert) => {
    const next = !effectiveRead(alert);
    setReadOverrides((prev) => ({ ...prev, [alert.id]: next }));
    if (next) {
      await alertService.markAsRead(alert.id);
    }
  };

  const markAllRead = async () => {
    const overrides: Record<string, boolean> = {};
    alerts.forEach((a) => {
      overrides[a.id] = true;
    });
    setReadOverrides((prev) => ({ ...prev, ...overrides }));
    const persistable = alerts.filter((a) => !effectiveRead(a));
    await Promise.allSettled(persistable.map((a) => alertService.markAsRead(a.id)));
  };

  if (loading) return <LoadingSpinner label="Loading alerts…" />;

  return (
    <div className="page-shell space-y-5">
      <PageHeader
        title="Alert center"
        description="Automated notifications for methane events, poor air quality and unusual patterns"
        meta={<MetaLine>{counts.all} total · {counts.critical} critical · {unreadCount} unread</MetaLine>}
        actions={
          <div className="flex items-center gap-2">
            <DemoBadge show={isDemo} />
            {unreadCount > 0 && (
              <button onClick={() => void markAllRead()} className="btn-secondary !py-1.5 !px-3 text-[13px] gap-1.5">
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>
        }
      />

      <AlertConsole
        alerts={visibleIntelAlerts}
        onAcknowledge={(id) =>
          setAckedIntelIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
        }
      />

      {/* Controls — horizontally scrollable filter bar on phone, inline on laptop */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="overflow-x-auto scrollbar-none -mx-1 px-1 max-w-full">
          <SegmentedControl<Filter>
            ariaLabel="Filter by severity"
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((sev) => ({
              value: sev,
              label: sev === 'all' ? 'All' : sev,
              count: counts[sev],
              dotColor: sev === 'all' ? undefined : SEVERITY_COLORS[sev],
            }))}
          />
        </div>
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <span className="mono-label uppercase text-muted">Sort</span>
          <SegmentedControl<SortMode>
            size="sm"
            ariaLabel="Sort alerts"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'recent', label: 'Newest' },
              { value: 'severity', label: 'Severity' },
            ]}
          />
        </div>
      </div>

      {/* Alert list */}
      <Panel flush bodyClassName="!px-0" className="animate-fade-up">
        <ul className="divide-rule">


          {visible.map((alert) => {
            const isRead = effectiveRead(alert);
            const isExpanded = expandedId === alert.id;
            return (
              <li key={alert.id} className="relative transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]">
                <span
                  className="absolute left-0 top-3 bottom-3 w-[2.5px] rounded-full transition-opacity duration-200"
                  style={{ backgroundColor: SEVERITY_COLORS[alert.severity], opacity: isRead ? 0.28 : 0.95 }}
                />
                <div className="pl-4 pr-4 sm:pl-6 py-4 transition-all duration-200 hover:bg-[var(--color-surface-2)] hover:pl-5 sm:hover:pl-7">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      className="min-w-0 flex-1 text-left group"
                      onClick={() => setExpandedId(isExpanded ? null : alert.id)}
                      aria-expanded={isExpanded}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        {!isRead && (
                          <span
                            className="inline-block rounded-full h-1.5 w-1.5 flex-shrink-0 bg-[var(--color-primary-bg)]"
                            aria-label="Unread"
                          />
                        )}
                        <h3 className={`text-[14px] ${isRead ? 'font-normal text-secondary' : 'font-medium'}`}>
                          {alert.location_name}
                        </h3>
                        <SeverityBadge severity={alert.severity} />
                        <span className="mono-label uppercase text-muted hidden sm:inline">
                          {alert.alert_type.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[13px] text-secondary mt-1 leading-relaxed line-clamp-2">{alert.reason}</p>
                      <p className="mono-label uppercase text-muted mt-2">
                        {timeAgo(alert.triggered_at)} · {alert.state ?? '—'} ·{' '}
                        {alert.data_source && alert.data_source !== 'simulated' ? alert.data_source.replace('_', ' ') : 'Simulated'}
                      </p>
                    </button>

                    <div className="flex items-center gap-0.5 flex-shrink-0 mt-0.5">
                      <button
                        onClick={() => void toggleRead(alert)}
                        className="btn-ghost !p-1.5"
                        title={isRead ? 'Mark as unread' : 'Mark as read'}
                        aria-label={isRead ? 'Mark as unread' : 'Mark as read'}
                      >
                        {isRead ? (
                          <MailOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
                        ) : (
                          <Mail className="w-3.5 h-3.5" strokeWidth={1.75} />
                        )}
                      </button>
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : alert.id)}
                        className="btn-ghost !p-1.5"
                        aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                        aria-expanded={isExpanded}
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                          strokeWidth={1.75}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-[var(--color-border)] space-y-2 animate-fade-in">
                      {alert.recommended_action && (
                        <p className="text-xs leading-relaxed text-secondary">
                          <span className="font-medium">Recommended action — </span>
                          {alert.recommended_action}
                        </p>
                      )}
                      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-2 pt-1">
                        {[
                          { label: 'Triggered', value: new Date(alert.triggered_at).toLocaleString() },
                          {
                            label: 'Coordinates',
                            value:
                              alert.latitude != null && alert.longitude != null
                                ? `${alert.latitude.toFixed(3)}, ${alert.longitude.toFixed(3)}`
                                : '—',
                          },
                          {
                            label: 'Source',
                            value:
                              alert.data_source && alert.data_source !== 'simulated'
                                ? alert.data_source.replace('_', ' ')
                                : 'Simulated',
                          },
                          { label: 'Type', value: alert.alert_type.replace('_', ' ') },
                        ].map((row) => (
                          <div key={row.label}>
                            <dt className="kicker mb-0.5">{row.label}</dt>
                            <dd className="text-xs text-secondary">{row.value}</dd>
                          </div>
                        ))}
                      </dl>
                      {alert.latitude != null && alert.longitude != null && (
                        <button
                          onClick={() =>
                            navigate(
                              `/map?lat=${alert.latitude}&lng=${alert.longitude}&name=${encodeURIComponent(alert.location_name ?? '')}`,
                            )
                          }
                          className="link text-xs inline-flex items-center gap-1 mt-1"
                        >
                          View on methane map
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}

          {visible.length === 0 && (
            <li>
              <EmptyState
                icon={Bell}
                title={`No ${filter === 'all' ? '' : `${filter} `}alerts`}
                description="The monitoring network is quiet right now."
              />
            </li>
          )}
        </ul>
      </Panel>
    </div>
  );
}

