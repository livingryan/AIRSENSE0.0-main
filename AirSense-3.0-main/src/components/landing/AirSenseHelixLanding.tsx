import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '@/contexts/ThemeContext';
import {
  generateAirSensePlates,
  type AirSensePlate,
} from '@/components/landing/helixPlates';
import { WindField } from '@/components/fx';
import { LiveTickerBar } from '@/components/landing/LiveTickerBar';
import { CityAtlasSection } from '@/components/landing/CityAtlasSection';
import { AtmosphericScrollScene } from '@/components/landing/AtmosphericScrollScene';
import { AirSenseLogoMark } from '@/components/brand/AirSenseLogo';
import { PlumeRibbon } from '@/components/future';
import { COPY } from '@/config/copy';
import { INDIA_CITIES } from '@/data/indiaCities';
import { aqiService } from '@/services/aqiService';
import { findCityContext } from '@/lib/intelligenceAdapters';

// #region motion math (tuned for desktop and mobile scroll choreography)
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeSine = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

const PHASE = {
  bio: [0, 0.06],
  split: [0.08, 0.36],
  helix: [0.02, 0.62],
  grid: [0.53, 0.63],
  gridStagger: 0.026,
  gridScroll: [0.8, 1],
  calmOut: [0.04, 0.2],
  calmIn: [0.42, 0.58],
} as const;

const HELIX = {
  perTurn: 7,
  slices: 4,
  pitch: 1.34,
  tiltZ: -17,
  tiltX: -9,
} as const;

function headlineState(p: number) {
  const t = easeInOut(seg(p, PHASE.split[0], PHASE.split[1]));
  return { l1: t, l2: -t, gone: t >= 1 };
}

function helixState(p: number) {
  const t = seg(p, PHASE.helix[0], PHASE.helix[1]);
  return {
    rise: easeSine(t) * 0.35 + t * 0.65,
    spin: -0.85 * Math.PI + t * 2.1 * Math.PI,
    t,
  };
}

function gridCardProgress(p: number, i: number) {
  const a = PHASE.grid[0] + i * PHASE.gridStagger;
  return easeOut(seg(p, a, a + (PHASE.grid[1] - PHASE.grid[0])));
}

function gridScrollProgress(p: number) {
  return easeInOut(seg(p, PHASE.gridScroll[0], PHASE.gridScroll[1]));
}
// #endregion

const px = (v: number) => v.toFixed(2) + 'px';

function prefersReduced() {
  return (
    typeof window !== 'undefined' &&
    !!window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const CSS = `
.ash-page {
  width: 100%;
  overflow-x: clip;
  background: var(--ash-bg);
  color: var(--ash-fg);
  font-family: var(--font-body, 'Source Sans 3 Variable', system-ui, sans-serif);
}
.ash-root {
  position: relative;
  width: 100%;
  isolation: isolate;
}
.ash-root img {
  max-width: none;
  display: block;
}
.ash-stage {
  position: sticky;
  top: 0;
  overflow: hidden;
  color: var(--ash-fg);
  background: var(--ash-bg);
  --ash-g: clamp(16px, 2.4vw, 36px);
  font-family: var(--font-body, 'Source Sans 3 Variable', system-ui, sans-serif);
}
.ash-view {
  position: absolute;
  inset: 0;
  perspective-origin: 50% 50%;
}
.ash-scene {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
  transform-style: preserve-3d;
}
.ash-screw,
.ash-group {
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
  transform-style: preserve-3d;
}
.ash-slice {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
  background-repeat: no-repeat;
  backface-visibility: hidden;
}
.ash-line {
  position: absolute;
  left: 0;
  top: 0;
  white-space: nowrap;
  font-family: var(--font-display, 'Playfair Display', Georgia, serif);
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.025em;
  padding-right: 0.08em;
}
.ash-line--accent {
  font-style: italic;
  color: var(--ash-accent-ink);
  font-weight: 500;
}
.ash-ch {
  display: inline-block;
}
.ash-root:not([data-ready='true']) .ash-view,
.ash-root:not([data-ready='true']) .ash-count,
.ash-root:not([data-ready='true']) .ash-fade {
  visibility: hidden;
}
.ash-root[data-ready='true'] .ash-ch {
  animation: ash-rise 0.62s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.ash-root[data-ready='true'] .ash-fade {
  animation: ash-fade 0.55s ease-out 0.42s both;
}
.ash-nav {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  z-index: 8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(var(--ash-g) * 0.65) var(--ash-g);
  background: var(--ash-bg);
  border-bottom: 1px solid var(--ash-rule-soft);
}
.ash-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--ash-fg);
  font-family: var(--font-body, 'Source Sans 3 Variable', system-ui, sans-serif);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}
.ash-links {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 26px;
  white-space: nowrap;
}
.ash-links a {
  color: var(--ash-muted);
  text-decoration: none;
  font-size: 13.5px;
  font-weight: 500;
  letter-spacing: 0.01em;
  transition: color 0.16s ease;
}
.ash-links a:hover {
  color: var(--ash-fg);
}
.ash-nav-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ash-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 16px;
  border-radius: 9999px;
  border: 1px solid var(--ash-rule);
  color: var(--ash-fg);
  background: transparent;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.01em;
  text-decoration: none;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}
.ash-pill-btn:hover {
  border-color: var(--ash-fg);
  background: var(--ash-surface);
}
.ash-mobile-link {
  display: none;
  min-height: 36px;
  align-items: center;
  padding: 4px 6px;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--ash-muted);
  text-decoration: none;
}
.ash-foot {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 6;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding: var(--ash-g);
}
.ash-foot-main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  max-width: min(760px, 100%);
}
.ash-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 44px;
  padding: 10px 22px;
  border-radius: 3px;
  background: var(--ash-crimson);
  color: #FFFFFF;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.015em;
  text-decoration: none;
  transition: background-color 0.16s ease, transform 0.16s ease;
}
.ash-cta:hover {
  background: var(--ash-crimson-hover);
  transform: translateY(-1px);
}
.ash-cta-outline {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 20px;
  border-radius: 3px;
  border: 1px solid var(--ash-rule);
  color: var(--ash-fg);
  background: transparent;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}
.ash-cta-outline:hover {
  border-color: var(--ash-fg);
  background: var(--ash-surface);
}
.ash-bio {
  margin: 0;
  max-width: 28rem;
  font-size: clamp(14px, 1.15vw, 16px);
  font-weight: 400;
  line-height: 1.48;
  color: var(--ash-muted);
}
.ash-foot-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.ash-hint {
  font-family: var(--font-mono, 'JetBrains Mono Variable', monospace);
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--ash-muted);
  white-space: nowrap;
}
.ash-count {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 3;
  font-family: var(--font-mono, 'JetBrains Mono Variable', monospace);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ash-muted);
  line-height: 1;
  white-space: nowrap;
}
.ash-grid {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
}
.ash-grid-head {
  position: absolute;
  left: var(--ash-g);
  right: var(--ash-g);
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--ash-rule);
  padding-bottom: 10px;
  opacity: 0;
  pointer-events: none;
}
.ash-grid-kicker {
  font-family: var(--font-mono, 'JetBrains Mono Variable', monospace);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ash-muted);
}
.ash-grid-enter {
  font-family: var(--font-body, 'Source Sans 3 Variable', system-ui, sans-serif);
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ash-accent-ink);
  text-decoration: none;
  pointer-events: auto;
}
.ash-grid-enter:hover {
  text-decoration: underline;
}
.ash-card {
  position: absolute;
  left: 0;
  top: 0;
  opacity: 0;
  text-decoration: none;
  color: inherit;
  display: block;
}
.ash-card-img {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--ash-rule);
  background: var(--ash-surface);
  transition: border-color 0.18s ease, transform 0.22s ease;
}
.ash-card:hover .ash-card-img {
  border-color: var(--ash-crimson);
  transform: translateY(-2px);
}
.ash-card-img img {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ash-cap {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-top: 8px;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.2;
}
.ash-cap-meta {
  font-family: var(--font-mono, 'JetBrains Mono Variable', monospace);
  font-size: 10.5px;
  font-weight: 500;
  color: var(--ash-muted);
}

/* Below-the-fold architectural regional index & scale band */
.ash-lower {
  position: relative;
  z-index: 2;
  background: var(--ash-bg);
  color: var(--ash-fg);
  border-top: 1px solid var(--ash-rule);
  --ash-g: clamp(16px, 2.4vw, 36px);
}
.ash-scale-wrap {
  padding: 18px var(--ash-g);
  border-bottom: 1px solid var(--ash-rule-soft);
}
.ash-scale-track {
  position: relative;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.ash-scale-ticks {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
}
.ash-scale-tick {
  width: 1px;
  height: 6px;
  background: var(--ash-rule);
}
.ash-scale-tick--major {
  height: 12px;
  background: var(--ash-fg);
  opacity: 0.45;
}
.ash-scale-needle {
  position: absolute;
  top: 50%;
  left: 0;
  width: 8px;
  height: 8px;
  margin-top: -4px;
  margin-left: -4px;
  background: var(--ash-crimson);
  transform: translateX(0) rotate(45deg);
  pointer-events: none;
  will-change: transform;
}
.ash-scale-labels {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-family: var(--font-mono, 'JetBrains Mono Variable', monospace);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--ash-muted);
}
.ash-lower-inner {
  padding: clamp(44px, 7vw, 96px) var(--ash-g) clamp(32px, 5vw, 60px);
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: clamp(32px, 5vw, 72px);
  align-items: start;
}
.ash-closing-h2 {
  margin: 0;
  font-family: var(--font-display, 'Playfair Display', Georgia, serif);
  font-weight: 500;
  font-size: clamp(2.15rem, 4.5vw, 4rem);
  line-height: 1.04;
  letter-spacing: -0.025em;
  color: var(--ash-fg);
}
.ash-closing-em {
  font-style: italic;
  color: var(--ash-accent-ink);
}
.ash-closing-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: clamp(22px, 3vw, 32px);
}
.ash-hub-list {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--ash-rule);
}
.ash-hub-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 14px;
  min-height: 54px;
  padding: 12px 2px;
  border-bottom: 1px solid var(--ash-rule-soft);
  text-decoration: none;
  color: var(--ash-fg);
  transition: border-color 0.16s ease;
}
.ash-hub-row:hover {
  border-bottom-color: var(--ash-crimson);
}
.ash-hub-city {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.25;
}
.ash-hub-zone {
  font-size: 13px;
  color: var(--ash-muted);
  margin-left: 10px;
  font-weight: 400;
}
.ash-hub-coords {
  font-family: var(--font-mono, 'JetBrains Mono Variable', monospace);
  font-size: 11px;
  color: var(--ash-muted);
  white-space: nowrap;
}
.ash-hub-arrow {
  color: var(--ash-muted);
  transition: transform 0.16s ease, color 0.16s ease;
}
.ash-hub-row:hover .ash-hub-arrow {
  color: var(--ash-crimson);
  transform: translateX(3px);
}
.ash-colophon {
  padding: 20px var(--ash-g) max(24px, env(safe-area-inset-bottom));
  border-top: 1px solid var(--ash-rule-soft);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 28px;
}
.ash-colophon-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px 22px;
}
.ash-colophon-links a {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--ash-muted);
  text-decoration: none;
  transition: color 0.15s ease;
}
.ash-colophon-links a:hover {
  color: var(--ash-fg);
}

@keyframes ash-rise {
  from {
    transform: translateY(42%);
    opacity: 0;
  }
  to {
    transform: none;
    opacity: 1;
  }
}
@keyframes ash-fade {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@media (max-width: 899px) {
  .ash-lower-inner {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 719px) {
  .ash-links {
    display: none;
  }
  .ash-mobile-link {
    display: inline-flex;
  }
  .ash-foot {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    padding-bottom: max(18px, env(safe-area-inset-bottom));
  }
  .ash-foot-right {
    width: 100%;
    flex-direction: row;
    align-items: center;
    justify-content: flex-end;
  }
  .ash-hub-zone {
    display: none;
  }
}
@media (max-height: 520px) {
  .ash-bio {
    display: none;
  }
  .ash-cta {
    min-height: 38px;
    padding: 8px 18px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ash-root[data-ready='true'] .ash-ch,
  .ash-root[data-ready='true'] .ash-fade {
    animation: none;
  }
}
.ash-kbd-hint{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border:1px solid var(--ash-rule);border-radius:999px;background:transparent;color:inherit;font-size:12.5px;cursor:pointer;transition:all 220ms cubic-bezier(.22,1,.36,1)}
.ash-kbd-hint:hover{border-color:var(--ash-crimson);transform:translateY(-1px)}
@media (max-width:760px){.ash-kbd-hint span{display:none}}
`;

export function AirSenseHelixLanding() {
  const { isDark } = useTheme();
  const rootRef = React.useRef<HTMLElement | null>(null);
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const viewRef = React.useRef<HTMLDivElement | null>(null);
  const groupRef = React.useRef<HTMLDivElement | null>(null);
  const screwRef = React.useRef<HTMLDivElement | null>(null);
  const l1Ref = React.useRef<HTMLHeadingElement | null>(null);
  const l2Ref = React.useRef<HTMLDivElement | null>(null);
  const countRef = React.useRef<HTMLDivElement | null>(null);
  const footRef = React.useRef<HTMLDivElement | null>(null);
  const gridRef = React.useRef<HTMLDivElement | null>(null);
  const gridHeadRef = React.useRef<HTMLDivElement | null>(null);
  const scaleTrackRef = React.useRef<HTMLDivElement | null>(null);
  const scaleNeedleRef = React.useRef<HTMLDivElement | null>(null);

  const [ready, setReady] = React.useState(false);
  const [reduced, setReduced] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(
    () => typeof window !== 'undefined' && window.innerWidth < 720,
  );
  const [plates, setPlates] = React.useState<AirSensePlate[]>([]);
  const [liveAqi, setLiveAqi] = React.useState<Record<string, number> | undefined>(undefined);

  React.useEffect(() => {
    let active = true;
    aqiService
      .getAqiObservations()
      .then((res) => {
        if (!active || res.isDemo || res.data.length === 0) return;
        const next: Record<string, number> = {};
        for (const obs of res.data) {
          if (!Number.isFinite(obs.aqi) || obs.aqi <= 0) continue;
          const city = findCityContext(obs.city, obs.state, obs.latitude, obs.longitude);
          if (city && next[city.id] === undefined) {
            next[city.id] = Math.round(obs.aqi);
          }
        }
        if (Object.keys(next).length > 0) setLiveAqi(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Load local bundled fonts once, then render deterministic telemetry canvas plates
  React.useEffect(() => {
    setReduced(prefersReduced());
    let live = true;
    const init = () => {
      if (!live) return;
      setPlates(generateAirSensePlates());
      setReady(true);
    };

    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    const fallbackTimer = window.setTimeout(init, 1400);
    if (fonts) {
      Promise.all([
        fonts.load('500 100px "Playfair Display"'),
        fonts.load('italic 500 100px "Playfair Display"'),
        fonts.load('500 14px "Source Sans 3 Variable"'),
        fonts.load('500 12px "JetBrains Mono Variable"'),
      ])
        .catch(() => undefined)
        .then(init);
    } else {
      init();
    }

    return () => {
      live = false;
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  React.useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 720);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const ribbon = React.useMemo(() => plates.slice(0, 12).reverse(), [plates]);
  const tiles = React.useMemo(() => plates.slice(0, 6), [plates]);
  const liveStats = React.useMemo(() => {
    const aqis = INDIA_CITIES.map((c) => ({ city: c, aqi: liveAqi?.[c.id] ?? c.seedAqi }));
    const meanAqi = Math.round(aqis.reduce((s, x) => s + x.aqi, 0) / aqis.length);
    const highest = aqis.reduce((best, x) => (x.aqi > best.aqi ? x : best), aqis[0]);
    const elevatedMethaneCount = INDIA_CITIES.filter((c) => c.seedMethanePpb > 2100).length;
    return {
      meanAqi,
      elevatedMethaneCount,
      highestCityName: highest.city.name,
      cityCount: INDIA_CITIES.length,
    };
  }, [liveAqi]);

  React.useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const view = viewRef.current;
    const group = groupRef.current;
    const screw = screwRef.current;
    const l1 = l1Ref.current;
    const l2 = l2Ref.current;
    const countEl = countRef.current;
    const foot = footRef.current;
    const grid = gridRef.current;
    const gridHead = gridHeadRef.current;

    if (
      !ready ||
      !root ||
      !stage ||
      !view ||
      !group ||
      !screw ||
      !l1 ||
      !l2 ||
      !countEl ||
      !foot ||
      !grid ||
      !gridHead ||
      ribbon.length === 0 ||
      tiles.length === 0
    ) {
      return;
    }

    const slices = Array.from(screw.children) as HTMLDivElement[];
    const cards = Array.from(grid.children).filter((el) =>
      el.classList.contains('ash-card'),
    ) as HTMLAnchorElement[];
    const n = ribbon.length;
    const S = HELIX.slices;

    const L = {
      W: 0,
      H: 0,
      R: 0,
      cw: 0,
      ch: 0,
      pitch: 0,
      dTheta: 0,
      persp: 0,
      zHead: 0,
      cols: 3,
      slot: [] as { x: number; y: number }[],
      tw: 0,
      th: 0,
      gridH: 0,
      top: 0,
      g: 0,
    };

    const layout = () => {
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      if (!W || !H) return;
      L.W = W;
      L.H = H;
      const mobile = W < 720;
      const g = parseFloat(getComputedStyle(foot).paddingLeft) || (mobile ? 16 : 32);
      L.g = g;

      const U = mobile ? Math.min(W * 1.15, H * 0.72) : Math.max(Math.min(W, H * 1.55), H * 0.62);
      L.cw = U * (mobile ? 0.48 : 0.39);
      L.ch = L.cw / 1.5;
      L.dTheta = (Math.PI * 2) / HELIX.perTurn;
      L.R = L.cw / L.dTheta;
      L.pitch = L.ch * HELIX.pitch;
      L.persp = U * 1.05;
      view.style.perspective = px(L.persp);

      const sw = 2 * L.R * Math.sin(L.dTheta / S / 2);
      const dy = (L.pitch * (L.dTheta / S)) / (Math.PI * 2);
      const skew = (Math.atan2(dy, sw) * 180) / Math.PI;

      for (let k = 0; k < slices.length; k++) {
        const back = k % 2;
        const i = Math.floor(k / (2 * S));
        const j = Math.floor(k / 2) % S;
        const a = i * L.dTheta + (j + 0.5) * (L.dTheta / S);
        const y = -(L.pitch * a) / (Math.PI * 2);
        const el = slices[k];
        el.style.width = px(sw + 2);
        el.style.height = px(L.ch);
        el.style.backgroundSize = px(sw * S) + ' ' + px(L.ch);
        el.style.backgroundPosition = px(1 - (back ? S - 1 - j : j) * sw) + ' 0px';
        el.style.transform =
          'rotateY(' +
          ((a * 180) / Math.PI).toFixed(3) +
          'deg) translate3d(' +
          px(-sw / 2 - 1) +
          ',' +
          px(y - L.ch / 2 + dy / 2) +
          ',' +
          px(L.R) +
          ') skewY(' +
          (-skew).toFixed(3) +
          'deg)' +
          (back ? ' translateX(' + px(sw + 2) + ') rotateY(180deg)' : '');
      }

      // Headline measurement in Playfair Display
      L.zHead = -L.R * 0.45;
      const s = L.persp / (L.persp - L.zHead);
      l1.style.fontSize = '100px';
      l2.style.fontSize = '100px';
      const w1 = l1.offsetWidth;
      const w2 = l2.offsetWidth;
      const cap = 0.72;
      const base = 0.86;
      const lead1 = l1.querySelector('[data-lead]') as HTMLElement | null;
      const o2 = lead1 ? lead1.offsetWidth / 100 : 1.2;
      const lg = cap * 0.18;
      const bw = Math.max(w1 / 100, o2 + w2 / 100 + 0.12);
      const bh = cap * 2 + lg;
      const f = Math.min(
        ((mobile ? 0.9 : 0.76) * W) / bw,
        ((mobile ? 0.28 : 0.36) * H) / bh,
      );
      const capH = cap * f;
      const left = -(bw * f) / 2 + (mobile ? 0 : W * 0.01);
      const topY = H * (mobile ? -0.11 : -0.07) - (bh * f) / 2;

      const place = (el: HTMLElement, x: number, capTop: number) => {
        el.style.fontSize = px(f / s);
        el.dataset.x = String(x / s);
        el.dataset.y = String((capTop - base * f + capH) / s);
      };

      place(l1, left, topY);
      place(l2, left + o2 * f, topY + capH + lg * f);

      const ch = countEl.offsetHeight;
      const baseline2 = topY + capH * 2 + lg * f;
      if (mobile) {
        countEl.style.left = px(W / 2 + left);
        countEl.style.top = px(H / 2 + baseline2 + 24);
      } else {
        countEl.style.left = px(W / 2 + left);
        countEl.style.top = px(H / 2 + baseline2 - ch);
      }

      const cols = mobile ? 2 : 3;
      const gx = mobile ? 12 : Math.round(g * 0.9);
      const gy = mobile ? 18 : Math.round(g * 0.95);
      const navH = (stage.querySelector('.ash-nav') as HTMLElement).offsetHeight;
      const headH = gridHead.offsetHeight || 30;
      const capRow = 28;
      const rows = Math.ceil(tiles.length / cols);
      L.top = navH + (mobile ? 14 : g * 0.55) + headH + 12;
      gridHead.style.top = px(navH + (mobile ? 8 : g * 0.4));
      const availH = Math.max(200, H - L.top - g);
      const maxRowH = Math.max(76, (availH - rows * capRow - (rows - 1) * gy) / rows);
      const maxColW = (W - 2 * g - (cols - 1) * gx) / cols;
      L.cols = cols;
      L.tw = Math.min(maxColW, maxRowH * 1.5);
      L.th = L.tw / 1.5;
      L.gridH = rows * (L.th + capRow) + (rows - 1) * gy;
      const rowOffset = Math.max(0, (W - 2 * g - (cols * L.tw + (cols - 1) * gx)) / 2);

      L.slot = tiles.map((_, i) => ({
        x: g + rowOffset + (i % cols) * (L.tw + gx),
        y: Math.floor(i / cols) * (L.th + capRow + gy),
      }));

      cards.forEach((c) => {
        const img = c.firstElementChild as HTMLElement;
        img.style.width = px(L.tw);
        img.style.height = px(L.th);
        c.style.width = px(L.tw);
      });

      draw(true);
    };

    let cur = 0;
    let goal = 0;
    const shade = new Float32Array(slices.length).fill(-1);

    const draw = (force?: boolean) => {
      const p = cur;
      const { W, H } = L;
      if (!W) return;
      const calm = reduced;

      const hd = headlineState(p);
      const out = calm ? 1 - seg(p, PHASE.calmOut[0], PHASE.calmOut[1]) : 1;
      const shift = W * 0.95;
      const z = L.zHead;
      const s = L.persp / (L.persp - z);

      const setHead = (el: HTMLElement, dx: number) => {
        const x = Number(el.dataset.x) + dx / s;
        const y = Number(el.dataset.y);
        el.style.transform = 'translate3d(' + px(x) + ',' + px(y) + ',' + px(z) + ')';
        el.style.opacity = calm ? String(out) : hd.gone ? '0' : '1';
      };

      setHead(l1, calm ? 0 : hd.l1 * shift);
      setHead(l2, calm ? 0 : hd.l2 * shift);

      const bioT = calm ? 1 - out : seg(p, PHASE.bio[0], PHASE.bio[1]);
      foot.style.opacity = String(1 - bioT);
      foot.style.transform = 'translateY(' + px(bioT * 36) + ')';
      foot.style.pointerEvents = bioT > 0.6 ? 'none' : 'auto';

      const cT = calm ? 1 - out : seg(p, PHASE.split[0], PHASE.split[0] + 0.08);
      countEl.style.opacity = String(1 - cT);
      countEl.style.transform = 'translateX(' + px(-cT * 28) + ')';

      const hx = helixState(p);
      if (calm || hx.t <= 0 || hx.t >= 1) {
        group.style.visibility = 'hidden';
      } else {
        group.style.visibility = 'visible';
        const span = (L.pitch * ((n - 1) * L.dTheta)) / (Math.PI * 2);
        const reach = H / 2 + span / 2 + L.ch * 1.6;
        const rise = reach - hx.rise * 2 * reach;
        const phi = hx.spin;
        const screwY = -(L.pitch * phi) / (Math.PI * 2);
        const centre = -(span / 2) + screwY;
        group.style.transform =
          'translate3d(' +
          px(-W * 0.04) +
          ',' +
          px(rise - centre) +
          ',' +
          px(-L.R) +
          ') rotateZ(' +
          HELIX.tiltZ +
          'deg) rotateX(' +
          HELIX.tiltX +
          'deg)';
        screw.style.transform =
          'rotateY(' +
          ((phi * 180) / Math.PI).toFixed(3) +
          'deg) translateY(' +
          px(screwY) +
          ')';

        for (let k = 0; k < slices.length; k++) {
          const i = Math.floor(k / (2 * S));
          const j = Math.floor(k / 2) % S;
          const a = i * L.dTheta + (j + 0.5) * (L.dTheta / S) + phi;
          const c = k % 2 ? -Math.cos(a) : Math.cos(a);
          if (c < -0.05) continue;
          const b = 0.72 + 0.28 * Math.max(0, c);
          if (force || Math.abs(b - shade[k]) > 0.025) {
            shade[k] = b;
            slices[k].style.filter = 'brightness(' + b.toFixed(3) + ')';
          }
        }
      }

      const scrollY = gridScrollProgress(p);
      const avail = H - L.top - L.g;
      const landY = H * 0.42;
      const endY =
        L.gridH <= avail ? L.top + (avail - L.gridH) / 2 : H - L.g - L.gridH;
      const baseY = landY + (endY - landY) * scrollY;

      const headAlpha = calm
        ? seg(p, PHASE.calmIn[0], PHASE.calmIn[1])
        : seg(p, 0.78, 0.94);
      gridHead.style.opacity = String(headAlpha);
      gridHead.style.pointerEvents = headAlpha > 0.6 ? 'auto' : 'none';

      for (let i = 0; i < cards.length; i++) {
        const el = cards[i];
        const slot = L.slot[i];
        const t = calm
          ? seg(p, PHASE.calmIn[0], PHASE.calmIn[1])
          : gridCardProgress(p, i);

        if (t <= 0) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        const img = el.firstElementChild as HTMLElement;
        const cap = el.lastElementChild as HTMLElement;

        if (calm) {
          el.style.opacity = String(t);
          el.style.pointerEvents = t > 0.6 ? 'auto' : 'none';
          el.style.transform = 'translate(' + px(slot.x) + ',' + px(baseY + slot.y) + ')';
          img.style.width = px(L.tw);
          img.style.height = px(L.th);
          cap.style.opacity = '1';
          continue;
        }

        const k = 1 - t;
        const grow = 1 + 0.36 * k;
        const w = L.tw * grow;
        const h = L.th * grow;
        const row = Math.floor(i / L.cols);
        const col = i % L.cols;
        const sx = slot.x - (w - L.tw) / 2;
        const sy = baseY + slot.y;
        let fromX = sx;
        let fromY = sy;
        if (row > 0) fromY = H + h * 0.1;
        else if (col === 0) fromX = -w * 1.05;
        else if (col === L.cols - 1) fromX = W + w * 0.05;
        else fromY = -h * 1.05;

        const x = sx + (fromX - sx) * k;
        const y = sy + (fromY - sy) * k;
        img.style.width = px(w);
        img.style.height = px(h);
        el.style.width = px(w);
        el.style.opacity = String(Math.min(1, t * 3));
        el.style.pointerEvents = t > 0.65 ? 'auto' : 'none';
        el.style.transform =
          'translate(' +
          px(x) +
          ',' +
          px(y) +
          ') perspective(' +
          px(L.persp) +
          ') rotateX(' +
          (k * 14).toFixed(2) +
          'deg)';
        cap.style.opacity = String(seg(t, 0.78, 1));
      }

      if (scaleTrackRef.current && scaleNeedleRef.current) {
        const trackW = scaleTrackRef.current.clientWidth;
        scaleNeedleRef.current.style.transform =
          'translateX(' + (p * trackW).toFixed(1) + 'px) rotate(45deg)';
      }
    };

    const target = () => {
      const r = root.getBoundingClientRect();
      const run = r.height - stage.offsetHeight;
      return run > 0 ? clamp01(-r.top / run) : 0;
    };

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      goal = target();
      if (reduced) {
        cur = goal;
      } else {
        const k = 1 - Math.exp(-dt / 105);
        cur += (goal - cur) * k;
        if (Math.abs(goal - cur) < 0.00005) cur = goal;
      }
      draw();
      raf = visible ? requestAnimationFrame(tick) : 0;
    };

    let visible = true;
    const io = new IntersectionObserver((es) => {
      visible = es[es.length - 1].isIntersecting;
      if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    io.observe(root);

    const ro = new ResizeObserver(() => layout());
    ro.observe(stage);
    layout();
    cur = target();
    draw(true);
    root.setAttribute('data-ready', 'true');
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [ready, reduced, ribbon.length, tiles]);

  const letters = (text: string, delay0: number) =>
    Array.from(text).map((c, i) => (
      <span
        key={i}
        className="ash-ch"
        style={{ animationDelay: delay0 + i * 0.04 + 's' }}
      >
        {c === ' ' ? <span style={{ display: 'inline-block', width: '0.24em' }} /> : c}
      </span>
    ));

  const screens = isMobile ? 3.2 : 4.2;
  const line1 = 'Air over';
  const line2 = 'the plume.';
  const firstWord = line1.split(' ')[0];
  const restWords = line1.slice(firstWord.length);

  // Strict 60 / 30 / 10 Theme Mapping
  const themeVars: React.CSSProperties = isDark
    ? {
        ['--ash-bg' as string]: '#111333',
        ['--ash-fg' as string]: '#F2F1EC',
        ['--ash-muted' as string]: '#AFAEA2',
        ['--ash-surface' as string]: '#1B1E4A',
        ['--ash-rule' as string]: 'rgba(175, 174, 162, 0.34)',
        ['--ash-rule-soft' as string]: 'rgba(175, 174, 162, 0.16)',
        ['--ash-crimson' as string]: '#D21319',
        ['--ash-crimson-hover' as string]: '#E0242A',
        ['--ash-accent-ink' as string]: '#FF7A7E',
      }
    : {
        ['--ash-bg' as string]: '#EAE9E2',
        ['--ash-fg' as string]: '#1B1E4A',
        ['--ash-muted' as string]: '#585850',
        ['--ash-surface' as string]: '#F7F6F2',
        ['--ash-rule' as string]: '#AFAEA2',
        ['--ash-rule-soft' as string]: 'rgba(27, 30, 74, 0.12)',
        ['--ash-crimson' as string]: '#D21319',
        ['--ash-crimson-hover' as string]: '#B50F14',
        ['--ash-accent-ink' as string]: '#D21319',
      };

  return (
    <div className="ash-page" style={themeVars}>
      <style>{CSS}</style>

      <section
        ref={rootRef}
        data-ready={ready ? 'true' : 'false'}
        className="ash-root"
        style={{ height: `calc(100svh * ${screens + 1})` }}
        aria-label="AirSense Overview"
      >
        <div ref={stageRef} className="ash-stage" style={{ height: '100svh', width: '100%' }}>
          <WindField density={1} accentRatio={0.14} fadeOnScroll />
          <div ref={viewRef} className="ash-view">
            <div className="ash-scene">
              <h1 ref={l1Ref} className="ash-line" style={{ margin: 0 }} aria-label="Air over the plume">
                <span data-lead="" style={{ display: 'inline-block' }}>
                  {letters(firstWord + ' ', 0.06)}
                </span>
                {letters(restWords.trimStart(), 0.06 + (firstWord.length + 1) * 0.04)}
              </h1>

              <div ref={l2Ref} className="ash-line ash-line--accent" aria-hidden="true">
                {letters(line2, 0.24)}
              </div>

              <div ref={groupRef} className="ash-group" aria-hidden="true" style={{ visibility: 'hidden' }}>
                <div ref={screwRef} className="ash-screw">
                  {ribbon.flatMap((pr, i) =>
                    Array.from({ length: HELIX.slices * 2 }, (_, j) => (
                      <div
                        key={`${pr.id}-${i}-${j}`}
                        className="ash-slice"
                        style={{ backgroundImage: `url(${JSON.stringify(pr.src)})` }}
                      />
                    )),
                  )}
                </div>
              </div>
            </div>
          </div>

          <div ref={countRef} className="ash-count">
            <span className="ash-fade" style={{ display: 'block' }}>
              {COPY.hero.kicker}
            </span>
          </div>

          <div ref={gridRef} className="ash-grid">
            <div ref={gridHeadRef} className="ash-grid-head">
              <span className="ash-grid-kicker">Modules</span>
              <Link to="/dashboard" className="ash-grid-enter">
                Full console →
              </Link>
            </div>

            {tiles.map((pr, i) => (
              <Link key={pr.id} to={pr.route} className="ash-card">
                <div className="ash-card-img">
                  <img
                    src={pr.src}
                    alt={`${pr.title}: ${pr.metric}`}
                    width={720}
                    height={480}
                    draggable={false}
                  />
                </div>
                <div className="ash-cap" style={{ opacity: 0 }}>
                  <span>{pr.title}</span>
                  <span className="ash-cap-meta">
                    {String(i + 1).padStart(2, '0')}/{String(tiles.length).padStart(2, '0')} · {pr.metric}
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div ref={footRef} className="ash-foot">
            <div className="ash-foot-main ash-fade">
              <Link to="/dashboard" className="ash-cta">
                <span>{COPY.hero.primary}</span>
                <span aria-hidden="true">▸</span>
              </Link>
              <p className="ash-bio">
                {COPY.hero.sub}
              </p>
              <div className="landing-live-rail" aria-label="National environmental snapshot">
                <span>
                  <small>National AQI mean</small>
                  <strong>{liveStats.meanAqi}</strong>
                </span>
                <span>
                  <small>Methane watch</small>
                  <strong>{liveStats.elevatedMethaneCount} zones</strong>
                </span>
                <span>
                  <small>Highest load</small>
                  <strong>{liveStats.highestCityName}</strong>
                </span>
                <span>
                  <small>Field coverage</small>
                  <strong>{liveStats.cityCount} cities</strong>
                </span>
              </div>
            </div>

            <div className="ash-foot-right ash-fade">
              <span className="ash-hint">Scroll ↓</span>
            </div>
          </div>

          <nav className="ash-nav ash-fade" aria-label="Main">
            <Link
              to="/"
              className="ash-brand aslogo"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
              }}
            >
              <AirSenseLogoMark size={20} />
              <span>AIRSENSE</span>
            </Link>

            <div className="ash-links">
              <Link to="/map">Map</Link>
              <Link to="/aqi">Air Quality</Link>
              <Link to="/weather">Weather</Link>
              <Link to="/source-analysis">Sources</Link>
              <Link to="/reports">Reports</Link>
            </div>

            <div className="ash-nav-actions">
              <Link to="/map" className="ash-mobile-link">
                Map
              </Link>
              <button
                className="ash-kbd-hint"
                onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
                aria-label="Open search"
              >
                <span>Search</span>
                <kbd className="fx-kbd">⌘K</kbd>
              </button>
              <Link to="/dashboard" className="ash-pill-btn">
                Console
              </Link>
            </div>
          </nav>
        </div>
      </section>

      <AtmosphericScrollScene />

      <section className="atmospheric-transition" aria-hidden="true">
        <PlumeRibbon intensity={0.45} />
        <div className="atmospheric-transition-line" />
        <div className="atmospheric-transition-copy font-mono">
          wind · chemistry · source · risk
        </div>
      </section>

      <LiveTickerBar liveAqi={liveAqi} />
      <CityAtlasSection liveAqi={liveAqi} />

      {/* Matching lower editorial index & coordinate footer */}
      <section className="ash-lower" aria-label="Regional station directory">
        <div className="ash-scale-wrap">
          <div ref={scaleTrackRef} className="ash-scale-track">
            <div className="ash-scale-ticks" aria-hidden="true">
              {Array.from({ length: 29 }, (_, idx) => (
                <span
                  key={idx}
                  className={
                    idx % 7 === 0 ? 'ash-scale-tick ash-scale-tick--major' : 'ash-scale-tick'
                  }
                />
              ))}
            </div>
            <div ref={scaleNeedleRef} className="ash-scale-needle" aria-hidden="true" />
          </div>
          <div className="ash-scale-labels">
            <span>08°N · KANYAKUMARI</span>
            <span>23°N · TROPIC</span>
            <span>37°N · HIMALAYAS</span>
          </div>
        </div>

        <div className="ash-lower-inner">
          <div>
            <h2 className="ash-closing-h2">
              Track every plume
              <br />
              <span className="ash-closing-em">before it settles.</span>
            </h2>
            <div className="ash-closing-actions">
              <Link to="/dashboard" className="ash-cta">
                <span>{COPY.hero.primary}</span>
                <span aria-hidden="true">▸</span>
              </Link>
              <Link to="/map" className="ash-cta-outline">
                {COPY.hero.secondary}
              </Link>
            </div>
          </div>
        </div>

        <footer className="ash-colophon">
          <Link
            to="/"
            className="ash-brand aslogo"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
            }}
          >
            <AirSenseLogoMark size={20} />
            <span>AIRSENSE</span>
          </Link>

          <nav className="ash-colophon-links" aria-label="Footer">
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/map">Map</Link>
            <Link to="/aqi">Air Quality</Link>
            <Link to="/weather">Weather</Link>
            <Link to="/source-analysis">Sources</Link>
            <Link to="/predictions">Predictions</Link>
            <Link to="/reports">Reports</Link>
            <Link to="/login">Sign in</Link>
          </nav>
        </footer>
      </section>
    </div>
  );
}
