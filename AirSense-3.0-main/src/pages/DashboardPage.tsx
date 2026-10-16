
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Radio,
  Layers,
  ExternalLink,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { usePageTitle } from '@/hooks/usePageTitle';


// Reference (baseline) methane series used for chart display. These are
// representative regional observations, not live instrument readings.
const METHANE_SERIES_MAP: Record<string, { time: string; ppm: number; baseline: number }[]> = {
  '24h': [
    { time: '00:00', ppm: 1.83, baseline: 1.88 },
    { time: '03:00', ppm: 1.85, baseline: 1.88 },
    { time: '06:00', ppm: 1.82, baseline: 1.88 },
    { time: '09:00', ppm: 1.91, baseline: 1.88 },
    { time: '12:00', ppm: 2.15, baseline: 1.88 },
    { time: '15:00', ppm: 2.45, baseline: 1.88 },
    { time: '18:00', ppm: 1.98, baseline: 1.88 },
    { time: '21:00', ppm: 1.89, baseline: 1.88 },
    { time: 'Now', ppm: 1.88, baseline: 1.88 },
  ],
  '7d': [
    { time: 'Mon', ppm: 1.84, baseline: 1.88 },
    { time: 'Tue', ppm: 1.86, baseline: 1.88 },
    { time: 'Wed', ppm: 1.92, baseline: 1.88 },
    { time: 'Thu', ppm: 2.38, baseline: 1.88 },
    { time: 'Fri', ppm: 2.01, baseline: 1.88 },
    { time: 'Sat', ppm: 1.87, baseline: 1.88 },
    { time: 'Sun', ppm: 1.90, baseline: 1.88 },
  ],
  '30d': [
    { time: 'Week 1', ppm: 1.86, baseline: 1.88 },
    { time: 'Week 2', ppm: 1.91, baseline: 1.88 },
    { time: 'Week 3', ppm: 2.04, baseline: 1.88 },
    { time: 'Week 4', ppm: 1.93, baseline: 1.88 },
    { time: 'Now', ppm: 1.88, baseline: 1.88 },
  ],
};

// Reference alert log entries used to populate the Alert Matrix. These are
// representative historical events, not live instrument telemetry.
const SENSOR_ALERT_LOGS: {
  id: string;
  timestamp: string;
  sensorId: string;
  zone: string;
  reading: string;
  status: string;
  priority: 'critical' | 'warning' | 'elevated' | 'nominal';
  action: string;
}[] = [
  {
    id: 'LOG-8821',
    timestamp: '3 mins ago',
    sensorId: 'SN-CH4-084',
    zone: 'Zone 7-B · North Landfill',
    reading: '2.45 ppm',
    status: 'Leak Detected',
    priority: 'critical',
    action: 'Dispatch field verification team',
  },
  {
    id: 'LOG-8819',
    timestamp: '24 mins ago',
    sensorId: 'SN-CH4-012',
    zone: 'Zone 3-A · Industrial Ridge',
    reading: '1.92 ppm',
    status: 'Maintenance Needed',
    priority: 'warning',
    action: 'Laser sensor calibration scheduled',
  },
  {
    id: 'LOG-8815',
    timestamp: '1 hour ago',
    sensorId: 'SN-CH4-105',
    zone: 'Zone 1-C · Agri-Biomass Site',
    reading: '2.08 ppm',
    status: 'Elevated Plume',
    priority: 'elevated',
    action: 'Review plume trajectory model',
  },
  {
    id: 'LOG-8809',
    timestamp: '3 hours ago',
    sensorId: 'SN-CH4-044',
    zone: 'Zone 5-D · Urban Perimeter',
    reading: '1.81 ppm',
    status: 'Nominal Baseline',
    priority: 'nominal',
    action: 'None required',
  },
  {
    id: 'LOG-8803',
    timestamp: '5 hours ago',
    sensorId: 'SN-CH4-092',
    zone: 'Zone 2-F · Petrochem Terminal',
    reading: '2.31 ppm',
    status: 'Leak Detected',
    priority: 'critical',
    action: 'Isolate and vent affected sector',
  },
];

export function DashboardPage() {
  usePageTitle('EVS Methane Detection Dashboard');
  const [activeRange, setActiveRange] = useState<'24h' | '7d' | '30d'>('24h');
  const [filterPriority, setFilterPriority] = useState<string>('all');

  const chartData = METHANE_SERIES_MAP[activeRange];

  const filteredLogs = SENSOR_ALERT_LOGS.filter((log) => {
    if (filterPriority === 'all') return true;
    return log.priority === filterPriority;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8 space-y-6">

      {/* ─────────────────────────────────────────────────────────────
          MODULE 1: HERO METRIC HEADER
          ───────────────────────────────────────────────────────────── */}
      <section aria-labelledby="hero-heading" className="rounded-2xl bg-slate-900/80 border border-slate-800 p-6 sm:p-8 shadow-2xl relative overflow-hidden backdrop-blur-xl">
        {/* Ambient atmospheric aura */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-slate-900/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-72 h-72 bg-slate-800/20 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-3">
            {/* Context meta & Green Pulse Indicator */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[11px] font-mono uppercase tracking-widest text-slate-400 font-semibold">
                Environmental Studies (EVS) · Atmospheric Methane Observatory
              </span>
              
            </div>

            {/* Readout Hero */}
            <div>
              <p className="text-xs text-slate-400 font-mono tracking-wider uppercase">
                Regional Observation
              </p>
              <div className="flex items-baseline gap-3 mt-1.5">
                <h1
                  id="hero-heading"
                  className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white font-mono"
                >
                  1.88
                </h1>
                <span className="text-2xl sm:text-3xl font-semibold text-[var(--color-primary-bg)] font-sans">
                  ppm
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1 text-[var(--color-primary-bg)]/90 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Within Safe Atmospheric Baseline
                </span>
                <span className="text-slate-600">·</span>
                <span>Global tropospheric standard ~1.80–1.92 ppm</span>
                <span className="text-slate-600">·</span>
                
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-3 self-start lg:self-center">
            <Link
              to="/map"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-primary-bg)] hover:bg-[var(--color-primary-bg-hover)] text-slate-950 text-xs font-bold shadow-lg shadow-[0_0_20px_rgba(124,156,197,0.25)] transition-all active:scale-95"
            >
              <span>Spatial Map</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          MODULE 2: DATA GRID PANELS (3 SUMMARY CARDS)
          ───────────────────────────────────────────────────────────── */}
      <section aria-label="Summary Data Grid" className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Summary Card 1: Monitoring Zones */}
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-5 hover:border-slate-700/80 transition-all duration-200 shadow-md">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Monitoring Zones
            </span>
            <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-[var(--color-text-secondary)]">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-bold font-mono text-white">24</span>
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">Regional Zones</span>
          </div>
          <p className="text-xs text-slate-400 mt-2.5">
            Regional monitoring coverage across active zones.
          </p>
          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>High Activity: 4 Zones</span>
            <span className="text-[var(--color-text-secondary)]">0 Unmapped</span>
          </div>
        </div>

        {/* Summary Card 2: Peak Emission Level (24h) */}
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-5 hover:border-slate-700/80 transition-all duration-200 shadow-md">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Peak Emission Level (24h)
            </span>
            <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[var(--color-text-secondary)]">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-bold font-mono text-white">2.45</span>
            <span className="text-xs font-semibold text-[var(--color-text-secondary)] font-mono">ppm</span>
          </div>
          <p className="text-xs text-slate-400 mt-2.5">
            Peak observed concentration in regional monitoring.
          </p>
          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>Observation window: 24h</span>
            <span className="text-[var(--color-text-secondary)] font-semibold">Under Review</span>
          </div>
        </div>

        {/* Summary Card 3: Monitoring Coverage */}
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-5 hover:border-slate-700/80 transition-all duration-200 shadow-md">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Monitoring Coverage
            </span>
            <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-[var(--color-text-secondary)]">
              <Radio className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl font-bold font-mono text-white">Regional</span>
            <span className="text-xs text-slate-400 font-mono">Network</span>
          </div>
          <p className="text-xs text-slate-400 mt-2.5">
            Regional monitoring network across active stations.
          </p>
          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>Data freshness:</span>
            <span className="text-[var(--color-text-secondary)]">Current</span>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          MODULE 3: INTERACTIVE ANALYTICS BLOCK
          ───────────────────────────────────────────────────────────── */}
      <section aria-labelledby="analytics-heading" className="rounded-2xl bg-slate-900/80 border border-slate-800 p-6 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 id="analytics-heading" className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-[var(--color-primary-bg)]" />
              <span>Methane Concentration Trends · Atmospheric CH₄</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Historical methane observations from regional monitoring stations.
            </p>
          </div>

          {/* Time range selector */}
          <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 self-start sm:self-auto">
            {(['24h', '7d', '30d'] as const).map((range) => (
              <button
                key={range}
                onClick={() => setActiveRange(range)}
                className={`px-3 py-1 rounded-lg text-xs font-mono uppercase tracking-wider transition-all ${
                  activeRange === range
                    ? 'bg-[var(--color-primary-bg)] text-slate-950 font-bold shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
                aria-pressed={activeRange === range}
              >
                {range}
              </button>
            ))}
          </div>
        </div>

        {/* Reference Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 px-4 rounded-xl bg-slate-950/60 border border-slate-800/70 text-xs font-mono">
          <div>
            <span className="text-slate-500 uppercase text-[10px]">Current Baseline</span>
            <p className="text-[var(--color-primary-bg)] font-bold text-sm">1.88 ppm</p>
          </div>
          <div>
            <span className="text-slate-500 uppercase text-[10px]">Period Minimum</span>
            <p className="text-slate-200 font-bold text-sm">1.82 ppm</p>
          </div>
          <div>
            <span className="text-slate-500 uppercase text-[10px]">Period Peak</span>
            <p className="text-[var(--color-text-secondary)] font-bold text-sm">2.45 ppm</p>
          </div>
          <div>
            <span className="text-slate-500 uppercase text-[10px]">Absorption Index</span>
            <p className="text-[var(--color-primary-bg)] font-bold text-sm">Observation Quality</p>
          </div>
        </div>

        {/* Time-series Line Chart Display Area */}
        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="ch4Glow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7C9CC5" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#7C9CC5" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="time"
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}
                tickLine={false}
                axisLine={{ stroke: '#334155' }}
              />
              <YAxis
                stroke="#64748b"
                domain={[1.7, 2.6]}
                tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#090d16',
                  borderColor: '#334155',
                  borderRadius: '0.75rem',
                  color: '#f8fafc',
                  fontSize: '12px',
                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)',
                }}
                labelStyle={{ color: '#94a3b8', marginBottom: '4px', fontFamily: 'monospace' }}
                formatter={(val) => [val != null ? `${Number(val).toFixed(2)} ppm` : '', 'CH₄ Methane']}
              />
              <Line
                type="monotone"
                dataKey="baseline"
                stroke="#475569"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                dot={false}
                name="Safe Baseline"
              />
              <Line
                type="monotone"
                dataKey="ppm"
                stroke="#7C9CC5"
                strokeWidth={2.75}
                dot={{ fill: "#7C9CC5", r: 3.5, strokeWidth: 1, stroke: "#0B1220" }}
                activeDot={{ r: 6, fill: "#7C9CC5", stroke: '#064e3b', strokeWidth: 2 }}
                name="CH₄ Observed"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          MODULE 4: ALERT MATRIX LIST
          ───────────────────────────────────────────────────────────── */}
      <section aria-labelledby="alerts-heading" className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-xl">
        <div className="p-5 sm:p-6 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 id="alerts-heading" className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--color-primary-bg)]" />
              <span>Alert Matrix · Regional Monitoring Events</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Representative alert history from reference monitoring data.
            </p>
          </div>

          {/* Priority filter pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All Events' },
              { id: 'critical', label: 'Leak Detected' },
              { id: 'warning', label: 'Maintenance' },
              { id: 'nominal', label: 'Nominal' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilterPriority(f.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  filterPriority === f.id
                    ? 'bg-slate-800 text-white border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 font-mono uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-5">Timestamp</th>
                <th className="py-3 px-5">Sensor Node / Zone</th>
                <th className="py-3 px-5">Gas Reading</th>
                <th className="py-3 px-5">Priority Status</th>
                <th className="py-3 px-5">Action Protocol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {filteredLogs.map((log) => {
                const isLeak = log.priority === 'critical';
                const isWarn = log.priority === 'warning';
                const isElev = log.priority === 'elevated';

                return (
                  <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-slate-400 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        <span>{log.timestamp}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-slate-200">{log.zone}</p>
                      <span className="font-mono text-[10px] text-slate-500">{log.sensorId}</span>
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-slate-100 whitespace-nowrap">
                      {log.reading}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                          isLeak
                            ? 'bg-rose-500/10 text-[var(--color-text-secondary)] border-rose-500/30'
                            : isWarn
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                            : isElev
                            ? 'bg-orange-500/10 text-orange-400 border-orange-500/30'
                            : 'bg-[var(--color-primary-bg)]/10 text-[var(--color-primary-bg)] border-[var(--color-primary-bg)]/30'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isLeak
                              ? 'bg-rose-400 animate-pulse'
                              : isWarn
                              ? 'bg-amber-400'
                              : isElev
                              ? 'bg-orange-400'
                              : 'bg-[var(--color-primary-bg)]'
                          }`}
                        />
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-slate-400 font-sans">
                      {log.action}
                    </td>
                  </tr>
                );
              })}

              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 font-mono">
                    No logs matching filter criteria
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

    </div>
  );
}

