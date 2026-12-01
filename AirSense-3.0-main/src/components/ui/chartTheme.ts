import { useEffect, useState } from 'react';

/**
 * Shared chart language — one consistent scientific voice
 * across every Recharts surface in the product, resolving CSS custom
 * properties at runtime so charts restyle dynamically on theme toggle.
 */

export function readCssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

export interface ResolvedChartTheme {
  colors: {
    primary: string;
    primaryText: string;
    primarySoft: string;
    secondary: string;
    secondarySoft: string;
    good: string;
    yellow: string;
    orange: string;
    red: string;
    prediction: string;
    surface: string;
    surface2: string;
    border: string;
    text: string;
    textMuted: string;
  };
  tick: { fontSize: number; fontFamily: string; fill: string };
  axisLine: { stroke: string };
  gridStroke: string;
  tooltipContentStyle: Record<string, string | number>;
  tooltipItemStyle: Record<string, string | number>;
  tooltipLabelStyle: Record<string, string | number>;
  tooltipCursor: { fill: string; stroke?: string };
}

export function getResolvedChartTheme(): ResolvedChartTheme {
  const fontMono = readCssVar('--font-mono', 'ui-monospace, monospace');
  const fontBody = readCssVar('--font-body', 'system-ui, sans-serif');
  const surface = readCssVar('--color-surface', '#F7F6F2');
  const surface2 = readCssVar('--color-surface-2', '#DFDED5');
  const border = readCssVar('--color-border-strong', '#AFAEA2');
  const text = readCssVar('--color-text', '#1B1E4A');
  const textMuted = readCssVar('--color-text-muted', '#494C6E');
  const primary = readCssVar('--color-primary-bg', '#D21319');
  const primaryText = readCssVar('--color-primary-text', '#B01015');
  const primarySoft = readCssVar('--color-primary-soft', 'rgba(210, 19, 25, 0.08)');
  const prediction = readCssVar('--color-prediction', '#1B1E4A');
  const good = readCssVar('--color-good', '#1F7A54');
  const yellow = readCssVar('--color-moderate', '#9E6B15');
  const orange = readCssVar('--color-warning', '#C94B14');
  const red = readCssVar('--color-critical', '#D21319');
  const tickColor = readCssVar('--chart-tick', textMuted);
  const axisColor = readCssVar('--chart-axis', border);
  const gridColor = readCssVar('--chart-grid', 'rgba(27, 30, 74, 0.09)');
  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  return {
    colors: {
      primary,
      primaryText,
      primarySoft,
      secondary: prediction,
      secondarySoft: isDark ? 'rgba(175, 174, 162, 0.16)' : 'rgba(27, 30, 74, 0.10)',
      good,
      yellow,
      orange,
      red,
      prediction,
      surface,
      surface2,
      border,
      text,
      textMuted,
    },
    tick: { fontSize: 10.5, fontFamily: fontMono, fill: tickColor },
    axisLine: { stroke: axisColor },
    gridStroke: gridColor,
    tooltipContentStyle: {
      backgroundColor: surface,
      border: `1px solid ${border}`,
      borderRadius: 10,
      fontSize: 12,
      fontFamily: fontBody,
      fontVariantNumeric: 'tabular-nums lining-nums',
      lineHeight: 1.5,
      color: text,
      boxShadow: isDark
        ? '0 12px 28px -6px rgba(0, 0, 0, 0.55)'
        : '0 8px 24px -6px rgba(15, 23, 42, 0.12)',
      padding: '8px 11px',
    },
    tooltipItemStyle: { color: text, padding: 0 },
    tooltipLabelStyle: {
      color: textMuted,
      fontSize: 11,
      fontWeight: 500,
      marginBottom: 2,
    },
    tooltipCursor: {
      fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.05)',
      stroke: border,
    },
  };
}

/**
 * React hook that returns resolved CSS-variable values for Recharts SVGs and
 * re-reads them immediately whenever `.dark` or root theme style changes,
 * without remounting the chart tree.
 */
export function useChartTheme(): ResolvedChartTheme {
  const [theme, setTheme] = useState<ResolvedChartTheme>(() => getResolvedChartTheme());

  useEffect(() => {
    const sync = () => setTheme(getResolvedChartTheme());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style'],
    });
    return () => observer.disconnect();
  }, []);

  return theme;
}

export const CHART_COLORS = {
  primary: 'var(--color-primary-bg)',
  primarySoft: 'var(--color-primary-soft)',
  secondary: 'var(--color-prediction)',
  secondarySoft: 'color-mix(in srgb, var(--color-prediction) 12%, transparent)',
  good: 'var(--color-good)',
  yellow: 'var(--color-moderate)',
  orange: 'var(--color-warning)',
  red: 'var(--color-critical)',
  prediction: 'var(--color-prediction)',
};

export const chartTick = { fontSize: 10.5, fontFamily: 'var(--font-mono)', fill: 'var(--chart-tick)' } as const;

export const chartAxisLine = { stroke: 'var(--chart-axis)' } as const;

export const chartGridStroke = 'var(--chart-grid)';

export const tooltipContentStyle = {
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  borderRadius: 8,
  fontSize: 12,
  fontFamily: 'var(--font-body)',
  fontVariantNumeric: 'tabular-nums lining-nums',
  lineHeight: 1.5,
  color: 'var(--color-text)',
  boxShadow: '0 8px 24px -6px rgba(14, 17, 19, 0.16)',
  padding: '8px 11px',
} as const;

export const tooltipItemStyle = { color: 'var(--color-text)', padding: 0 } as const;

export const tooltipLabelStyle = {
  color: 'var(--color-text-muted)',
  fontSize: 11,
  fontWeight: 500,
  marginBottom: 2,
} as const;

export const tooltipCursor = { fill: 'rgba(127, 127, 127, 0.07)' } as const;
