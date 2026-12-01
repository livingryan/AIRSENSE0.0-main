import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { aqiService } from '@/services/aqiService';
import type { AqiObservation } from '@/types';
import { AQI_CATEGORIES, getAqiCategory } from '@/data/indiaData';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PageHeader, MetaLine } from '@/components/ui/PageHeader';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { Panel } from '@/components/ui/Panel';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { NumberTicker } from '@/components/ui/NumberTicker';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/EmptyState';
import { TrendIndicator } from '@/components/ui/TrendIndicator';
import { FavoriteStar } from '@/components/ui/FavoriteStar';
import { mean } from '@/lib/stats';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useChartTheme } from '@/components/ui/chartTheme';

/** Public-health interpretation per Indian AQI category (CPCB guidance). */
const AQI_HEALTH_GUIDANCE: Record<string, string> = {
  Good: 'Air quality is satisfactory and poses little or no risk. Outdoor activity is safe for everyone.',
  Satisfactory:
    'Minor breathing discomfort is possible for people with lung or heart conditions during prolonged outdoor exertion.',
  Moderate:
    'Breathing discomfort is likely for people with respiratory or cardiac conditions, children and older adults. Limit prolonged outdoor exertion.',
  Poor: 'Breathing discomfort for most people on prolonged exposure. Move outdoor activity indoors where possible.',
  'Very Poor': 'Respiratory illness risk even for healthy people on prolonged exposure. Avoid outdoor activity.',
  Severe:
    'Serious health impact for everyone. Stay indoors, keep windows closed and use air filtration if available.',
};


export function AqiPage() {
  usePageTitle('Air quality');
  const chartTheme = useChartTheme();
  const [aqiData, setAqiData] = useState<AqiObservation[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [selectedCity, setSelectedCity] = useState<AqiObservation | null>(null);
  const [trend, setTrend] = useState<{ date: string; aqi: number; pm25: number; pm10: number }[]>([]);
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<'desc' | 'asc' | 'name'>('desc');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const res = await aqiService.getAqiObservations();
      setAqiData(res.data);
      setIsDemo(res.isDemo);
      const firstCity = res.data[0] ?? null;
      setSelectedCity(firstCity);
      setLoading(false);
      if (firstCity) {
        const [trendRes, enriched] = await Promise.all([
          aqiService.getAqiTrend(firstCity.city, 30),
          aqiService.enrichCityObservation(firstCity),
        ]);
        setTrend(trendRes.data);
        setSelectedCity(enriched);
        setAqiData((prev) => prev.map((row) => (row.id === enriched.id ? enriched : row)));
      }
    }
    load();
  }, []);

  const handleCitySelect = async (city: string) => {
    const obs = aqiData.find((a) => a.city === city) ?? null;
    setSelectedCity(obs);
    if (obs) {
      const [trendRes, enriched] = await Promise.all([
        aqiService.getAqiTrend(obs.city, 30),
        aqiService.enrichCityObservation(obs),
      ]);
      setTrend(trendRes.data);
      setSelectedCity(enriched);
      setAqiData((prev) => prev.map((row) => (row.id === enriched.id ? enriched : row)));
    }
  };

  // ── AQI intelligence — historical comparison & trend direction ──
  const trendValues = useMemo(() => trend.map((t) => t.aqi), [trend]);

  // Network-wide category distribution (computed from loaded stations)
  const distribution = useMemo(
    () =>
      AQI_CATEGORIES.map((c) => ({
        label: c.label,
        color: c.color,
        count: aqiData.filter((a) => a.aqi >= c.range[0] && a.aqi <= c.range[1]).length,
      })).filter((d) => d.count > 0),
    [aqiData],
  );
  const distributionTotal = distribution.reduce((sum, d) => sum + d.count, 0);

  if (loading) return <LoadingSpinner label="Loading air quality data…" />;

  const cat = selectedCity ? getAqiCategory(selectedCity.aqi) : null;
  const ranked = [...aqiData].sort((a, b) => b.aqi - a.aqi);
  const sortedList =
    sortMode === 'asc'
      ? [...aqiData].sort((a, b) => a.aqi - b.aqi)
      : sortMode === 'name'
        ? [...aqiData].sort((a, b) => a.city.localeCompare(b.city))
        : ranked;
  const filtered = sortedList.filter((a) => a.city.toLowerCase().includes(search.toLowerCase()));
  const rankOfSelected = selectedCity ? ranked.findIndex((a) => a.id === selectedCity.id) + 1 : 0;
  const pollutantData = selectedCity
    ? [
        { name: 'PM2.5', value: selectedCity.pm25 ?? 0, max: 250 },
        { name: 'PM10', value: selectedCity.pm10 ?? 0, max: 430 },
        { name: 'NO2', value: selectedCity.no2 ?? 0, max: 200 },
        { name: 'SO2', value: selectedCity.so2 ?? 0, max: 200 },
        { name: 'CO', value: selectedCity.co ?? 0, max: 10 },
        { name: 'O3', value: selectedCity.o3 ?? 0, max: 180 },
      ]
    : [];
  const dominantName = selectedCity?.dominant_pollutant?.toUpperCase();

  const currentAqiValue = trendValues[trendValues.length - 1] ?? selectedCity?.aqi ?? null;
  const avg7 = trendValues.length >= 7 ? mean(trendValues.slice(-7)) : null;
  const avg30 = trendValues.length >= 14 ? mean(trendValues) : null;
  const prevWeekAvg = trendValues.length >= 14 ? mean(trendValues.slice(-14, -7)) : null;
  const weekOverWeekPct =
    avg7 !== null && prevWeekAvg !== null && prevWeekAvg !== 0 ? ((avg7 - prevWeekAvg) / prevWeekAvg) * 100 : null;
  const trendDirection =
    weekOverWeekPct === null || Math.abs(weekOverWeekPct) < 3 ? 'stable' : weekOverWeekPct > 0 ? 'up' : 'down';
  const comparisonMax = Math.max(currentAqiValue ?? 0, avg7 ?? 0, avg30 ?? 0, 1);


  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Air quality"
        description="Real-time AQI monitoring across Indian cities"
        meta={<MetaLine>{aqiData.length} stations reporting</MetaLine>}
        actions={<DemoBadge show={isDemo} />}
      />

      {/* Category scale — quiet inline legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {AQI_CATEGORIES.map((c) => (
          <span key={c.label} className="flex items-center gap-1.5 text-xs text-secondary">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.color }} />
            {c.label}
            <span className="mono-label text-muted">{c.range[0]}–{c.range[1]}</span>
          </span>
        ))}
      </div>

      {/* Network snapshot — category distribution across monitored stations */}
      {distributionTotal > 0 && (
        <div className="flex items-center gap-4 flex-wrap">
          <div className="w-full sm:w-auto sm:min-w-[220px] flex-1 max-w-xl">
            <div className="h-[6px] rounded-full overflow-hidden flex bg-[var(--color-surface-2)]">
              {distribution.map((d) => (
                <div
                  key={d.label}
                  className="h-full transition-all duration-500"
                  style={{ width: `${(d.count / distributionTotal) * 100}%`, backgroundColor: d.color }}
                  title={`${d.label}: ${d.count}`}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3.5 flex-wrap">
            {distribution.map((d) => (
              <span key={d.label} className="flex items-center gap-1.5 mono-label uppercase text-muted">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: d.color }} />
                {d.label} <span className="tnum">{d.count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Mobile horizontally swipeable city chips (< lg) */}
      {filtered.length > 0 && (
        <div className="flex lg:hidden items-center gap-2 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
          {filtered.slice(0, 16).map((a) => {
            const c = getAqiCategory(a.aqi);
            const active = selectedCity?.id === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => handleCitySelect(a.city)}
                className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                  active
                    ? 'border-[var(--color-primary-bg)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] font-semibold'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-secondary'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c.color }} />
                <span>{a.city}</span>
                <span className="font-mono text-[11px] opacity-80">{a.aqi}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* City ranking table — left on laptop (order-1), below detail card on mobile (order-2) */}
        <Panel
          className="order-2 lg:order-1 lg:col-span-3"
          flush
          title="City ranking"
          description="Select a station to inspect"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl<'desc' | 'asc' | 'name'>
                size="sm"
                ariaLabel="Sort cities"
                value={sortMode}
                onChange={setSortMode}
                options={[
                  { value: 'desc', label: 'Worst' },
                  { value: 'asc', label: 'Cleanest' },
                  { value: 'name', label: 'A–Z' },
                ]}
              />
              <div className="relative w-36 sm:w-40">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter cities…"
                  className="input-field !py-[5px] !pl-8 text-[13px]"
                />
              </div>
            </div>
          }
        >
          <div className="overflow-x-auto scrollbar-thin max-h-[340px] lg:max-h-[520px] overflow-y-auto">
            <table className="table-data w-full">
              <thead className="sticky top-0 bg-[var(--color-surface)] z-10">
                <tr>
                  <th className="!pl-5 w-10">#</th>
                  <th>City</th>
                  <th className="!text-right">AQI</th>
                  <th>Status</th>
                  <th className="!pr-5 text-right">Dominant</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => {
                  const c = getAqiCategory(a.aqi);
                  const isActive = selectedCity?.id === a.id;
                  return (
                    <tr
                      key={a.id}
                      className={`row-click ${isActive ? 'row-active' : ''}`}
                      onClick={() => handleCitySelect(a.city)}
                    >
                      <td className="num !pl-5 text-muted">{String(ranked.indexOf(a) + 1).padStart(2, '0')}</td>
                      <td>
                        <p className={`font-medium ${isActive ? '' : ''}`}>{a.city}</p>
                        <p className="text-[11px] text-muted">{a.state}</p>
                      </td>
                      <td className="num !text-right">
                        <span className="metric-value text-[15px]" style={{ color: c.color }}>{a.aqi}</span>
                      </td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
                          <span className="status-dot" style={{ backgroundColor: c.color }} />
                          {c.label}
                        </span>
                      </td>
                      <td className="mono-label uppercase text-muted !pr-5 text-right">
                        {a.dominant_pollutant ?? '—'}
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="!pl-5 py-10 text-center text-sm text-muted">
                      {search ? `No cities match “${search}”` : 'No verified observations available'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* Selected city — first on mobile (order-1), right column on laptop (order-2) */}
        <div className="order-1 lg:order-2 lg:col-span-2 space-y-4">
          {selectedCity && cat ? (
            <>
              <SpotlightCard className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-panel animate-fade-up">
                <div className="flex items-start justify-between mb-5">
                  <div className="min-w-0">
                    <span className="mono-label text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] mb-2 inline-block">
                      Rank #{String(rankOfSelected).padStart(2, '0')} Nationally
                    </span>
                    <h2 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2 mt-1">
                      {selectedCity.city}
                      <FavoriteStar
                        name={selectedCity.city}
                        state={selectedCity.state}
                        latitude={selectedCity.latitude}
                        longitude={selectedCity.longitude}
                      />
                    </h2>
                    <p className="text-[13px] text-secondary mt-0.5">{selectedCity.state} • CPCB Station</p>
                  </div>
                  <div className="text-right">
                    <p className="metric-value text-[44px] font-bold leading-none" style={{ color: cat.color }}>
                      <NumberTicker value={selectedCity.aqi} />
                    </p>
                    <span
                      className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full mt-1.5"
                      style={{
                        backgroundColor: `${cat.color}20`,
                        color: cat.color,
                        border: `1px solid ${cat.color}40`,
                      }}
                    >
                      {cat.label}
                    </span>
                  </div>
                </div>

                {/* Interactive CPCB AQI Spectrum Gauge */}
                <div className="mb-5">
                  <div className="flex items-center justify-between text-[10.5px] font-mono text-muted mb-1.5">
                    <span>CPCB SPECTRUM (0–500)</span>
                    <span className="tnum">{selectedCity.aqi} / 500</span>
                  </div>
                  <div className="relative h-2.5 rounded-full overflow-visible flex bg-[var(--color-surface-2)]">
                    {AQI_CATEGORIES.map((c, idx) => (
                      <div
                        key={c.label}
                        className={`h-full flex-1 ${idx === 0 ? 'rounded-l-full' : ''} ${idx === AQI_CATEGORIES.length - 1 ? 'rounded-r-full' : ''}`}
                        style={{ backgroundColor: c.color, opacity: 0.78 }}
                        title={`${c.label} (${c.range[0]}–${c.range[1]})`}
                      />
                    ))}
                    {/* Animated position marker */}
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[var(--color-surface)] border-2 shadow-md transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{
                        left: `${Math.max(2, Math.min(98, (selectedCity.aqi / 500) * 100))}%`,
                        borderColor: cat.color,
                        boxShadow: `0 0 12px ${cat.color}88`,
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[var(--color-border)]/70">
                  <div className="p-3 rounded-xl bg-[var(--color-surface-2)]/60 border border-[var(--color-border)]/60">
                    <p className="kicker !text-[10px] mb-1">Dominant Pollutant</p>
                    <p className="mono-label uppercase text-[15px] font-bold text-[var(--color-text)]">{selectedCity.dominant_pollutant ?? 'N/A'}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-surface-2)]/60 border border-[var(--color-border)]/60">
                    <p className="kicker !text-[10px] mb-1">Observation Date</p>
                    <p className="mono-label text-[13px] font-medium text-[var(--color-text)]">{new Date(selectedCity.observed_at).toLocaleDateString()}</p>
                  </div>
                </div>
              </SpotlightCard>

              {/* AQI intelligence — comparison, trend & interpretation */}
              {currentAqiValue !== null && (
                <Panel
                  title="AQI intelligence"
                  description={`${selectedCity.city} · historical comparison and interpretation`}
                  className="animate-fade-up"
                >
                  {/* Trend direction */}
                  <div className="flex items-center justify-between mb-4 pb-4 border-b border-[var(--color-border)]">
                    <span className="text-[13px] text-muted">Week-over-week direction</span>
                    <TrendIndicator
                      direction={trendDirection}
                      label={weekOverWeekPct !== null ? `${weekOverWeekPct > 0 ? '+' : ''}${weekOverWeekPct.toFixed(1)}%` : undefined}
                    />
                  </div>

                  {/* Historical comparison — current vs 7-day vs 30-day */}
                  <p className="kicker mb-3">Historical comparison</p>
                  <ul className="space-y-2.5 mb-5">
                    {[
                      { label: 'Current', value: currentAqiValue, emphasized: true },
                      { label: '7-day avg', value: avg7, emphasized: false },
                      { label: '30-day avg', value: avg30, emphasized: false },
                    ]
                      .filter((row) => row.value !== null)
                      .map((row) => (
                        <li key={row.label} className="flex items-center gap-3">
                          <span className={`w-[68px] flex-shrink-0 text-xs ${row.emphasized ? 'font-medium' : 'text-muted'}`}>
                            {row.label}
                          </span>
                          <div className="flex-1 h-[6px] rounded-full bg-[var(--color-surface-2)] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${row.emphasized ? '' : 'opacity-50'}`}
                              style={{
                                width: `${((row.value ?? 0) / comparisonMax) * 100}%`,
                                backgroundColor: cat?.color,
                              }}
                            />
                          </div>
                          <span className="metric-value text-[13px] w-9 text-right tnum">{Math.round(row.value ?? 0)}</span>
                        </li>
                      ))}
                  </ul>

                  {/* Health interpretation */}
                  {cat && AQI_HEALTH_GUIDANCE[cat.label] && (
                    <div className="pt-4 border-t border-[var(--color-border)]">
                      <p className="kicker mb-2">Health Guidance</p>
                      <div
                        className="p-3.5 rounded-xl border leading-relaxed text-[13px]"
                        style={{
                          backgroundColor: `${cat.color}10`,
                          borderColor: `${cat.color}35`,
                        }}
                      >
                        <p className="font-medium text-[var(--color-text)]">{AQI_HEALTH_GUIDANCE[cat.label]}</p>
                      </div>
                      <p className="text-[10.5px] text-muted mt-2">
                        Official CPCB standard advisories • Public health reference
                      </p>
                    </div>
                  )}
                </Panel>
              )}

              <Panel title="Pollutant breakdown" description="Concentration by pollutant · dominant highlighted" className="animate-fade-up">
                {/* Animated horizontal concentration bars */}
                <ul className="space-y-2 mb-5">
                  {pollutantData.map((p) => {
                    const isDom = p.name === dominantName;
                    const pct = Math.max(3, Math.min(100, (p.value / p.max) * 100));
                    return (
                      <li key={p.name} className="flex items-center gap-3">
                        <span className={`w-12 font-mono text-[11px] ${isDom ? 'font-bold text-[var(--color-warning-text)]' : 'text-muted'}`}>
                          {p.name}
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: isDom ? chartTheme.colors.orange : chartTheme.colors.primary,
                            }}
                          />
                        </div>
                        <span className="w-16 text-right font-mono text-[11.5px] tnum text-[var(--color-text)]">
                          {p.value.toFixed(1)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <ResponsiveContainer width="100%" height={150}>
                  <BarChart data={pollutantData} margin={{ top: 4, right: 4, bottom: 0, left: -22 }}>
                    <CartesianGrid stroke={chartTheme.gridStroke} vertical={false} />
                    <XAxis dataKey="name" tick={chartTheme.tick} axisLine={chartTheme.axisLine} tickLine={false} dy={4} />
                    <YAxis tick={chartTheme.tick} axisLine={false} tickLine={false} width={40} />
                    <Tooltip
                      contentStyle={chartTheme.tooltipContentStyle}
                      itemStyle={chartTheme.tooltipItemStyle}
                      labelStyle={chartTheme.tooltipLabelStyle}
                      cursor={chartTheme.tooltipCursor}
                    />
                    <Bar dataKey="value" radius={[3, 3, 0, 0]} name="µg/m³">
                      {pollutantData.map((p) => (
                        <Cell key={p.name} fill={p.name === dominantName ? chartTheme.colors.orange : chartTheme.colors.secondary} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Panel>

              <Panel title="30-day trend" description="AQI compared with PM2.5" className="animate-fade-up">
                <ResponsiveContainer width="100%" height={190}>
                  <LineChart data={trend} margin={{ top: 4, right: 8, bottom: 0, left: -22 }}>
                    <CartesianGrid stroke={chartTheme.gridStroke} vertical={false} />
                    <XAxis dataKey="date" tick={chartTheme.tick} axisLine={chartTheme.axisLine} tickLine={false} interval={6} dy={4} />
                    <YAxis tick={chartTheme.tick} axisLine={false} tickLine={false} width={44} />
                    <Tooltip
                      contentStyle={chartTheme.tooltipContentStyle}
                      itemStyle={chartTheme.tooltipItemStyle}
                      labelStyle={chartTheme.tooltipLabelStyle}
                      cursor={{ stroke: 'var(--color-border-strong)' }}
                    />
                    <Line type="monotone" dataKey="aqi" stroke={chartTheme.colors.primary} strokeWidth={1.75}
                      dot={(props) => (
                        <circle key={props.key} cx={props.cx} cy={props.cy} r={2.5}
                          fill={getAqiCategory(props.payload.aqi).color} stroke="var(--color-surface)" strokeWidth={1} />
                      )}
                      name="AQI" activeDot={{ r: 3, strokeWidth: 0 }} />
                    <Line type="monotone" dataKey="pm25" stroke={chartTheme.colors.secondary} strokeWidth={1.5} strokeDasharray="4 3" dot={false} name="PM2.5" activeDot={{ r: 3, strokeWidth: 0 }} />
                  </LineChart>
                </ResponsiveContainer>
              </Panel>
            </>
          ) : (
            <Panel className="animate-fade-up">
              <EmptyState
                title="No verified observations available"
                description="Select a monitoring station when verified observations are recorded."
              />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
