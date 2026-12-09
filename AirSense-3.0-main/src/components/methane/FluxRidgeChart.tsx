import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { FluxPoint, PlumeEvent } from '@/intelligence';
import { useRafLoop } from '@/hooks/useRafLoop';
import { useReducedMotion } from '@/hooks/useMediaQuery';

interface Props {
  points: FluxPoint[];
  events: PlumeEvent[];
  /** Minimum height in px. The chart grows to fill extra space, never collapses below this. */
  minHeight?: number;
  onScrub?: (point: FluxPoint | null) => void;
}

interface Palette {
  fg: string;
  crimson: string;
  bg: string;
}

function readPalette(): Palette {
  if (typeof window === 'undefined') {
    return { fg: '#141A24', crimson: '#B3322C', bg: '#F2EFE9' };
  }
  const s = getComputedStyle(document.documentElement);
  const get = (primary: string, fallbackVar: string, fb: string) =>
    s.getPropertyValue(primary).trim() || s.getPropertyValue(fallbackVar).trim() || fb;
  return {
    fg: get('--ash-fg', '--color-text', '#141A24'),
    crimson: get('--ash-crimson', '--color-primary-bg', '#B3322C'),
    bg: get('--ash-bg', '--color-bg', '#F2EFE9'),
  };
}

function rgbTriplet(color: string): string {
  const c = color.trim();
  if (c.startsWith('#')) {
    const hex = c.slice(1);
    const full = hex.length === 3 ? hex.split('').map((x) => x + x).join('') : hex;
    const n = parseInt(full, 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  }
  const m = c.match(/\d+/g);
  return m && m.length >= 3 ? `${m[0]},${m[1]},${m[2]}` : '20,26,36';
}

const PAD = { l: 44, r: 14, t: 18, b: 26 };
const MIN_DRAW = 24; // never draw below this in either axis

export function FluxRidgeChart({ points, events, minHeight = 200, onScrub }: Props) {
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const revealRef = useRef(0);
  const hoverRef = useRef<number | null>(null);
  const overlayRafRef = useRef(0);
  const sizeRef = useRef({ w: 0, h: 0 });
  const reduced = useReducedMotion();

  const palette = useMemo(readPalette, []);
  const fgRgb = useMemo(() => rgbTriplet(palette.fg), [palette.fg]);
  const crimsonRgb = useMemo(() => rgbTriplet(palette.crimson), [palette.crimson]);

  const geometry = useMemo(() => {
    if (points.length < 2) return null;
    const maxPpb = Math.max(...points.map((p) => p.ppb)) * 1.04;
    const minPpb = Math.min(...points.map((p) => p.background)) * 0.985;
    return { maxPpb, minPpb, range: Math.max(1, maxPpb - minPpb) };
  }, [points]);

  useEffect(() => {
    revealRef.current = reduced ? 1 : 0;
  }, [points, reduced]);

  const ready = useCallback(
    () => sizeRef.current.w >= MIN_DRAW && sizeRef.current.h >= MIN_DRAW,
    [],
  );

  const xAt = useCallback((i: number) => {
    const plotW = sizeRef.current.w - PAD.l - PAD.r;
    return PAD.l + (i / Math.max(1, points.length - 1)) * plotW;
  }, [points.length]);

  const yAt = useCallback((v: number) => {
    if (!geometry) return 0;
    const plotH = sizeRef.current.h - PAD.t - PAD.b;
    return PAD.t + plotH - ((v - geometry.minPpb) / geometry.range) * plotH;
  }, [geometry]);

  const drawBase = useCallback(() => {
    const canvas = baseRef.current;
    if (!canvas || !geometry || points.length < 2 || !ready()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h } = sizeRef.current;
    const plotH = h - PAD.t - PAD.b;
    const reveal = revealRef.current;
    const visible = Math.max(2, Math.floor(points.length * reveal));

    ctx.clearRect(0, 0, w, h);

    // Clip everything to the plot box so nothing can paint outside the panel.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    ctx.strokeStyle = `rgba(${fgRgb},0.09)`;
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgba(${fgRgb},0.45)`;
    for (let g = 0; g <= 3; g += 1) {
      const v = geometry.minPpb + (geometry.range / 3) * g;
      const gy = Math.round(yAt(v)) + 0.5;
      if (gy < PAD.t - 2 || gy > PAD.t + plotH + 2) continue;
      ctx.beginPath();
      ctx.moveTo(PAD.l, gy);
      ctx.lineTo(w - PAD.r, gy);
      ctx.stroke();
      ctx.fillText(`${Math.round(v)}`, 4, gy);
    }

    ctx.beginPath();
    ctx.moveTo(xAt(0), yAt(points[0].background));
    for (let i = 1; i < visible; i += 1) ctx.lineTo(xAt(i), yAt(points[i].background));
    ctx.strokeStyle = `rgba(${fgRgb},0.26)`;
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    const grd = ctx.createLinearGradient(0, PAD.t, 0, PAD.t + plotH);
    grd.addColorStop(0, `rgba(${crimsonRgb},0.34)`);
    grd.addColorStop(1, `rgba(${crimsonRgb},0.03)`);
    ctx.beginPath();
    ctx.moveTo(xAt(0), yAt(points[0].background));
    for (let i = 0; i < visible; i += 1) ctx.lineTo(xAt(i), yAt(points[i].ppb));
    for (let i = visible - 1; i >= 0; i -= 1) ctx.lineTo(xAt(i), yAt(points[i].background));
    ctx.closePath();
    ctx.fillStyle = grd;
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < visible; i += 1) {
      const px = xAt(i);
      const py = yAt(points[i].smoothed);
      if (i === 0) ctx.moveTo(px, py);
      else {
        const pxPrev = xAt(i - 1);
        const pyPrev = yAt(points[i - 1].smoothed);
        ctx.quadraticCurveTo(pxPrev, pyPrev, (pxPrev + px) / 2, (pyPrev + py) / 2);
      }
    }
    ctx.strokeStyle = palette.crimson;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    for (const ev of events.slice(0, 6)) {
      const si = points.findIndex((p) => p.timestamp >= ev.startedAt);
      if (si < 0 || si >= visible) continue;
      const ei = points.findIndex((p) => p.timestamp >= ev.endedAt);
      const x1 = xAt(si);
      const x2 = xAt(ei < 0 ? visible - 1 : Math.min(ei, visible - 1));
      ctx.fillStyle = `rgba(${crimsonRgb},0.08)`;
      ctx.fillRect(x1, PAD.t, Math.max(2, x2 - x1), plotH);
      ctx.strokeStyle = `rgba(${crimsonRgb},0.55)`;
      ctx.beginPath();
      ctx.moveTo(x1, PAD.t);
      ctx.lineTo(x1, PAD.t + plotH);
      ctx.stroke();
    }

    ctx.restore();
  }, [geometry, points, events, palette.crimson, fgRgb, crimsonRgb, ready, xAt, yAt]);

  const drawOverlay = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas || !geometry || !ready()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { w, h } = sizeRef.current;
    const plotH = h - PAD.t - PAD.b;
    ctx.clearRect(0, 0, w, h);

    const idx = hoverRef.current;
    if (idx === null || idx < 0 || idx >= points.length) return;

    const hx = xAt(idx);
    const hy = yAt(points[idx].ppb);

    ctx.strokeStyle = `rgba(${fgRgb},0.35)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx, PAD.t);
    ctx.lineTo(hx, PAD.t + plotH);
    ctx.stroke();

    ctx.fillStyle = palette.crimson;
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.bg;
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [geometry, points, palette.crimson, palette.bg, fgRgb, ready, xAt, yAt]);

  /** Measure BOTH axes from the live box. Never trust a prop for height. */
  const resize = useCallback(() => {
    const wrap = wrapRef.current;
    const base = baseRef.current;
    const overlay = overlayRef.current;
    if (!wrap || !base || !overlay) return;

    const rect = wrap.getBoundingClientRect();
    const w = Math.max(0, Math.floor(rect.width));
    const h = Math.max(0, Math.floor(rect.height));
    sizeRef.current = { w, h };

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const canvas of [base, overlay]) {
      const pw = Math.max(1, Math.floor(w * dpr));
      const ph = Math.max(1, Math.floor(h * dpr));
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
      // Do NOT set inline style width/height; CSS inset:0 already sizes them.
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    drawBase();
    drawOverlay();
  }, [drawBase, drawOverlay]);

  useEffect(() => {
    resize();
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => resize());
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [resize]);

  useRafLoop(() => {
    if (revealRef.current < 1) {
      revealRef.current = Math.min(1, revealRef.current + 0.022);
      drawBase();
    }
  }, !reduced && points.length > 1);

  const scheduleOverlay = useCallback(() => {
    if (overlayRafRef.current) return;
    overlayRafRef.current = requestAnimationFrame(() => {
      overlayRafRef.current = 0;
      drawOverlay();
    });
  }, [drawOverlay]);

  const handleMove = useCallback((e: React.PointerEvent) => {
    const wrap = wrapRef.current;
    if (!wrap || points.length < 2 || !ready()) return;
    const rect = wrap.getBoundingClientRect();
    const rel = (e.clientX - rect.left - PAD.l) / Math.max(1, rect.width - PAD.l - PAD.r);
    const idx = Math.round(Math.min(1, Math.max(0, rel)) * (points.length - 1));
    if (idx !== hoverRef.current) {
      hoverRef.current = idx;
      scheduleOverlay();
      onScrub?.(points[idx]);
    }
  }, [points, ready, scheduleOverlay, onScrub]);

  const handleLeave = useCallback(() => {
    hoverRef.current = null;
    scheduleOverlay();
    onScrub?.(null);
  }, [scheduleOverlay, onScrub]);

  useEffect(() => () => {
    if (overlayRafRef.current) cancelAnimationFrame(overlayRafRef.current);
  }, []);

  return (
    <div
      ref={wrapRef}
      className="flux-ridge"
      style={{ minHeight }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      role="img"
      aria-label="Methane concentration against local background with plume events marked"
    >
      <canvas ref={baseRef} className="flux-ridge-base" />
      <canvas ref={overlayRef} className="flux-ridge-overlay" />
    </div>
  );
}
