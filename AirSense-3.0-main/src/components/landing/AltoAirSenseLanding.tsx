import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
import { ArrowUpRight, Radio } from 'lucide-react';
import { aqiService } from '@/services/aqiService';
import { methaneService } from '@/services/methaneService';
import {
  CORRIDOR_STEPS,
  INDIA_FULL_GEO,
  MAP_H,
  MAP_W,
  PIPELINE_STEPS,
  SPECTRAL_CARDS,
  TELEMETRY_MODALITIES,
  WORLD_LAND_PATH,
  type SpectralCard,
} from './altoLandingData';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin);
}

const useIso = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;
const REDUCE_MQ = '(prefers-reduced-motion: reduce)';
const prefersReduced = () => typeof window !== 'undefined' && window.matchMedia(REDUCE_MQ).matches;

function groupThousands(n: number) {
  const s = String(Math.round(Math.abs(n)));
  return (n < 0 ? '-' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

// #region noise & procedural textures (warm ash clouds + film grain — zero external assets)
function hash2(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function noise2(x: number, y: number, period: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const a = hash2(x0, yi, seed);
  const b = hash2(x1, yi, seed);
  const c = hash2(x0, yi + 1, seed);
  const d = hash2(x1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, period: number, seed: number, octaves: number) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = period;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise2(x, y, p, seed + o * 17);
    norm += amp;
    x *= 2;
    y *= 2;
    p *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paint tileable warm dusk cloud/aerosol bank lit from above in stone-parchment tones (no blue tint). */
function paintWarmClouds(w: number, h: number, seed: number, cover: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(w, h);
  const cells = 6;
  const field = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const band = Math.exp(-Math.pow((t - 0.58) / 0.26, 2));
    for (let x = 0; x < w; x++) {
      const wx = (x / w) * cells;
      const wy = (y / h) * cells * (h / w) * 2.4;
      const warp = fbm(wx + 3.1, wy + 7.7, cells, seed + 101, 3) - 0.5;
      const n = fbm(wx + warp * 0.9, wy + warp * 0.6, cells, seed, 5);
      field[y * w + x] = n * (0.55 + 0.75 * band) - (1 - band) * 0.18;
    }
  }
  const lo = 0.62 - cover * 0.2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const n = field[i];
      const above = field[Math.max(0, y - 5) * w + x];
      let a = (n - lo) / 0.11;
      a = a < 0 ? 0 : a > 1 ? 1 : a;
      a = a * a * (3 - 2 * a);
      const lit = Math.max(0, Math.min(1, 0.52 + (n - above) * 6.5));
      const base = 105 + lit * 118;
      // Subtle warm parchment tint — red-shifted relative to blue
      img.data[i * 4] = Math.min(255, base + 14);
      img.data[i * 4 + 1] = Math.min(255, base + 3);
      img.data[i * 4 + 2] = Math.max(0, base - 10);
      img.data[i * 4 + 3] = a * 235;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL('image/png');
}

function paintGrain() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 140;
  const ctx = cv.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(140, 140);
  const r = rng(19);
  for (let i = 0; i < 140 * 140; i++) {
    const v = r() * 255;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = Math.max(0, v - 4);
    img.data[i * 4 + 2] = Math.max(0, v - 8);
    img.data[i * 4 + 3] = 20;
  }
  ctx.putImageData(img, 0, 0);
  return cv.toDataURL('image/png');
}
// #endregion

// #region map camera math
function cameraFor(box: [number, number, number, number], aspect: number, minW: number, pad: number) {
  const bw = box[2] - box[0];
  const bh = box[3] - box[1];
  const cx = box[0] + bw / 2;
  const cy = box[1] + bh / 2;
  const w = Math.max(bw * pad, minW, bh * pad * aspect);
  const h = w / aspect;
  return [cx - w / 2, cy - h / 2, w, h];
}

function toScreen(px: number, py: number, vb: number[], sw: number, sh: number) {
  const s = Math.max(sw / vb[2], sh / vb[3]);
  const ox = (sw - vb[2] * s) / 2;
  const oy = (sh - vb[3] * s) / 2;
  return [ox + (px - vb[0]) * s, oy + (py - vb[1]) * s];
}
// #endregion

// #region procedural SVG artwork (Himalayan/Basin Ridge, Basin Topography, Aerosol Cluster, Cartridges, Optical Cell)
const coneHalf = (y: number) => 42 + 780 * Math.pow(Math.max(0, y - 205) / 795, 1.55);
const CONE =
  'M-40 1000L-40 975C260 930 500 760 640 520C700 410 738 300 762 214L790 204L812 211L838 212C862 300 900 410 960 520C1100 760 1340 930 1640 975L1640 1000Z';

function buildPeak() {
  const r = rng(26);
  const lit: string[] = [];
  const shade: string[] = [];
  for (let k = 0; k < 46; k++) {
    const t = -0.96 + (k / 45) * 1.92 + (r() - 0.5) * 0.03;
    const len = 0.55 + r() * 0.45;
    const left: string[] = [];
    const right: string[] = [];
    const wob = r() * 6;
    for (let s = 0; s <= 12; s++) {
      const q = (s / 12) * len;
      const y = 214 + q * 786;
      const x = 800 + t * coneHalf(y) + Math.sin(q * 9 + wob) * (2 + q * 10);
      const w = 0.4 + q * (3 + r() * 5);
      left.push(`${+(x - w).toFixed(1)} ${+y.toFixed(1)}`);
      right.unshift(`${+(x + w).toFixed(1)} ${+y.toFixed(1)}`);
    }
    const d = `M${left.join('L')}L${right.join('L')}Z`;
    (t < 0.12 ? lit : shade).push(d);
  }
  const crowns = (y0: number, amp: number, rMin: number, rMax: number, seed: number) => {
    const rr = rng(seed);
    let d = '';
    for (let x = -30; x < 1640; ) {
      const rad = rMin + rr() * (rMax - rMin);
      const y = y0 + Math.sin(x / 140 + seed) * amp + rr() * 10;
      d += `M${+(x - rad).toFixed(1)} ${+y.toFixed(1)}a${rad.toFixed(1)} ${rad.toFixed(1)} 0 1 0 ${(rad * 2).toFixed(1)} 0a${rad.toFixed(1)} ${rad.toFixed(1)} 0 1 0 ${(-rad * 2).toFixed(1)} 0`;
      x += rad * 1.25;
    }
    return d;
  };
  return { lit: lit.join(''), shade: shade.join(''), back: crowns(800, 22, 14, 26, 3), front: crowns(870, 18, 18, 34, 9) };
}

function PeakArt({ uid }: { uid: string }) {
  const v = React.useMemo(buildPeak, []);
  return (
    <svg className="as-peak" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}cone`} x1="0.28" y1="0" x2="0.78" y2="0">
          <stop offset="0" stopColor="var(--as-peak)" />
          <stop offset="0.5" stopColor="var(--as-peak)" />
          <stop offset="0.56" stopColor="var(--as-peakShade)" />
          <stop offset="1" stopColor="var(--as-peakShade)" />
        </linearGradient>
        <linearGradient id={`${uid}haze`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--as-skyBottom)" stopOpacity="0" />
          <stop offset="0.55" stopColor="var(--as-skyBottom)" stopOpacity="0.1" />
          <stop offset="1" stopColor="var(--as-skyBottom)" stopOpacity="0.65" />
        </linearGradient>
        <clipPath id={`${uid}clip`}>
          <path d={CONE} />
        </clipPath>
      </defs>
      <path d={CONE} fill={`url(#${uid}cone)`} />
      <g clipPath={`url(#${uid}clip)`}>
        <path d={v.shade} fill="#000" opacity="0.26" />
        <path d={v.lit} fill="#f5ece1" opacity="0.14" />
        <path d={v.back} fill="var(--as-leaf)" opacity="0.52" />
        <rect x="-40" y="815" width="1700" height="200" fill="var(--as-leaf)" opacity="0.45" />
        <path d={v.front} fill="var(--as-leafDark)" />
        <rect x="-40" y="885" width="1700" height="130" fill="var(--as-leafDark)" />
        <path d={CONE} fill={`url(#${uid}haze)`} />
      </g>
    </svg>
  );
}

function FarRidge({ uid }: { uid: string }) {
  return (
    <svg className="as-far" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path
        d="M-60 1000L-60 700C40 640 120 520 210 420L236 404L262 418C300 470 330 500 372 470L440 392L470 384L494 400C560 500 700 640 820 700L820 1000Z"
        fill="var(--as-ridge)"
      />
      <path
        d="M900 1000L900 760C1040 700 1150 620 1250 600C1330 585 1420 640 1660 700L1660 1000Z"
        fill="var(--as-ridge)"
        opacity="0.82"
      />
      <g className="as-smoke">
        <defs>
          <radialGradient id={`${uid}puff`}>
            <stop offset="0" stopColor="#F5ECE1" stopOpacity="0.42" />
            <stop offset="0.55" stopColor="#E9A63C" stopOpacity="0.18" />
            <stop offset="1" stopColor="#D7291F" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="472" cy="364" rx="44" ry="26" fill={`url(#${uid}puff)`} />
        <ellipse cx="498" cy="326" rx="64" ry="34" fill={`url(#${uid}puff)`} opacity="0.8" />
        <ellipse cx="534" cy="284" rx="84" ry="40" fill={`url(#${uid}puff)`} opacity="0.6" />
        <ellipse cx="582" cy="240" rx="108" ry="44" fill={`url(#${uid}puff)`} opacity="0.4" />
      </g>
    </svg>
  );
}

function Stars() {
  const d = React.useMemo(() => {
    const r = rng(11);
    let s = '';
    for (let i = 0; i < 150; i++) s += `M${Math.round(r() * 1600)} ${Math.round(r() * r() * 620)}h0`;
    return s;
  }, []);
  return (
    <svg className="as-stars" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d={d} stroke="#F5ECE1" strokeWidth="2.1" strokeLinecap="round" opacity="0.72" />
    </svg>
  );
}

function buildBasinField() {
  const r = rng(5);
  const ellipse = (x: number, y: number, rx: number, ry: number) =>
    `M${(x - rx).toFixed(1)} ${y.toFixed(1)}a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(rx * 2).toFixed(1)} 0a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(-rx * 2).toFixed(1)} 0`;
  const H0 = 400;
  const N = 15;
  const rowY = (k: number) => H0 + 660 * Math.pow(k / N, 1.85);
  const beds: string[] = [];
  const tones = ['', '', '', ''];
  let nodes = '';
  for (let k = 0; k < N; k++) {
    const top = rowY(k);
    const bot = rowY(k + 1);
    const band = bot - top;
    const ridge = band * 0.84;
    const sway = (x: number) => Math.sin(x / (180 + k * 40) + k * 1.7) * band * 0.18;
    let d = `M-60 ${(top + ridge).toFixed(1)}`;
    for (let x = -60; x <= 1660; x += 40) d += `L${x} ${(top + band * 0.16 + sway(x)).toFixed(1)}`;
    d += `L1660 ${(top + ridge).toFixed(1)}Z`;
    beds.push(d);
    const rad = Math.max(1.2, band * 0.2);
    const count = Math.min(1300, Math.round(1620 / (rad * 0.45)));
    for (let i = 0; i < count; i++) {
      const x = -60 + r() * 1720;
      const lift = r();
      const y = top + band * 0.2 + sway(x) + lift * ridge * 0.62;
      const t = lift < 0.22 ? 3 : r() < 0.5 ? 2 : r() < 0.6 ? 1 : 0;
      const rr = rad * (0.5 + r() * 0.55) * (t === 3 ? 0.7 : 1);
      tones[t] += ellipse(x, y, rr, rr * 0.72);
      if (k > N - 6 && r() < 0.032) {
        const br = rad * 0.17;
        for (let b = 0; b < 3; b++) nodes += ellipse(x + (r() - 0.5) * rad, y + rad * 0.4 + r() * rad * 0.3, br, br);
      }
    }
  }
  return { beds, tones, nodes, H0 };
}

function BasinFieldArt({ uid }: { uid: string }) {
  const f = React.useMemo(buildBasinField, []);
  return (
    <svg className="as-field-art" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}fog`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--as-skyBottom)" stopOpacity="0" />
          <stop offset="0.24" stopColor="var(--as-skyBottom)" stopOpacity="0.92" />
          <stop offset="0.6" stopColor="var(--as-skyBottom)" stopOpacity="0.34" />
          <stop offset="1" stopColor="var(--as-skyBottom)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}bed`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--as-leaf)" />
          <stop offset="1" stopColor="var(--as-leafDark)" />
        </linearGradient>
      </defs>
      <path d="M300 420C460 340 620 200 730 110L752 98L782 102L806 96L832 110C950 200 1130 340 1300 420Z" fill="var(--as-ridge)" />
      <rect x="-60" y={f.H0} width="1720" height={1000 - f.H0 + 20} style={{ fill: 'color-mix(in srgb, var(--as-leafDark) 75%, #0e0d0d)' }} />
      {f.beds.map((d, i) => (
        <path key={i} d={d} fill={`url(#${uid}bed)`} />
      ))}
      <path d={f.tones[0]} style={{ fill: 'color-mix(in srgb, var(--as-leafDark) 74%, var(--as-leaf))' }} />
      <path d={f.tones[1]} fill="var(--as-leaf)" />
      <path d={f.tones[2]} style={{ fill: 'color-mix(in srgb, var(--as-leaf) 82%, #d8c87a)' }} />
      <path d={f.tones[3]} style={{ fill: 'color-mix(in srgb, var(--as-leaf) 72%, #e9d99a)' }} />
      <path d={f.nodes} fill="var(--as-accent)" />
      <rect x="-60" y={f.H0 - 80} width="1720" height="360" fill={`url(#${uid}fog)`} />
    </svg>
  );
}

/** 9-node interactive aerosol / CH4 plume sphere cluster overlapping monumental year typography. */
const PLUME_SPHERES: [number, number, number, number][] = [
  [300, 205, 34, 1],
  [372, 214, 36, 3],
  [246, 236, 33, 2],
  [420, 252, 35, 3],
  [330, 262, 42, 3],
  [262, 300, 38, 3],
  [392, 306, 40, 2],
  [322, 336, 37, 3],
  [458, 300, 30, 0],
];

function PlumeClusterArt({ uid }: { uid: string }) {
  const tones = [
    ['#A7C77A', '#5E8A42', '#263F1A'],
    ['#F6BE5C', '#E07A22', '#873A0F'],
    ['#F27D59', '#C8281D', '#620D0D'],
    ['#EE4D3E', '#A81515', '#420509'],
  ];
  return (
    <svg className="as-cluster" viewBox="0 0 600 460" aria-hidden="true">
      <defs>
        {tones.map((t, i) => (
          <radialGradient key={i} id={`${uid}p${i}`} cx="0.34" cy="0.3" r="0.72">
            <stop offset="0" stopColor={t[0]} />
            <stop offset="0.52" stopColor={t[1]} />
            <stop offset="1" stopColor={t[2]} />
          </radialGradient>
        ))}
        <linearGradient id={`${uid}arc`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#C9A86A" />
          <stop offset="1" stopColor="#5D482B" />
        </linearGradient>
      </defs>
      <path d="M90 120C190 185 320 205 460 155" fill="none" stroke={`url(#${uid}arc)`} strokeWidth="6" strokeLinecap="round" opacity="0.6" />
      <path d="M180 250C250 285 380 285 480 250" fill="none" stroke="var(--as-accent)" strokeWidth="2.5" strokeDasharray="5 7" opacity="0.75" />
      {PLUME_SPHERES.map(([cx, cy, r, k], i) => (
        <g key={i} className="as-sphere">
          <circle cx={cx + 5} cy={cy + 9} r={r} fill="#000" opacity="0.26" />
          <circle cx={cx} cy={cy} r={r} fill={`url(#${uid}p${k})`} />
          <ellipse cx={cx - r * 0.3} cy={cy - r * 0.34} rx={r * 0.25} ry={r * 0.14} transform={`rotate(-26 ${cx - r * 0.3} ${cy - r * 0.34})`} fill="#FFF8EF" opacity="0.32" />
          <circle cx={cx} cy={cy} r={r * 1.24} fill="none" stroke="#FFF8EF" strokeOpacity="0.14" strokeWidth="1" />
        </g>
      ))}
    </svg>
  );
}

/** Tactile 3D pointer-tilt hardware unit (Spectrometer Module / Surface Node). */
function ModuleUnitArt({
  kind,
  name,
  sub,
  badgeText,
  color,
  uid,
}: {
  kind: 'satellite' | 'surface' | 'array';
  name: string;
  sub: string;
  badgeText: string;
  color: string;
  uid: string;
}) {
  if (kind === 'surface') {
    return (
      <svg className="as-pack-art" viewBox="0 0 300 420" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}box`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.3" />
            <stop offset="0.3" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="1" stopColor="#000" stopOpacity="0.36" />
          </linearGradient>
        </defs>
        <ellipse cx="150" cy="400" rx="115" ry="10" fill="#000" opacity="0.28" />
        <path d="M220 72L262 56V368L220 386Z" fill={color} />
        <path d="M220 72L262 56V368L220 386Z" fill="#000" opacity="0.35" />
        <rect x="40" y="72" width="180" height="314" rx="8" fill={color} />
        <rect x="40" y="72" width="180" height="314" rx="8" fill={`url(#${uid}box)`} />
        <g color="var(--as-cream)" fill="var(--as-cream)">
          <circle cx="130" cy="112" r="14" fill="none" stroke="var(--as-cream)" strokeWidth="2.5" opacity="0.8" />
          <circle cx="130" cy="112" r="4" />
          <text x="130" y="172" textAnchor="middle" className="as-pack-word" fontSize="34">
            CPCB
          </text>
          <rect x="76" y="186" width="108" height="1.5" />
          <text x="130" y="210" textAnchor="middle" className="as-pack-sm">
            {name.toUpperCase()}
          </text>
          <text x="130" y="228" textAnchor="middle" className="as-pack-xs">
            {sub.toUpperCase()}
          </text>
          <path d="M70 306H190M85 280L115 306L145 272L175 306" fill="none" stroke="var(--as-cream)" strokeWidth="1.8" />
          <text x="130" y="362" textAnchor="middle" className="as-pack-sm">
            {badgeText}
          </text>
        </g>
      </svg>
    );
  }
  return (
    <svg className="as-pack-art" viewBox="0 0 300 420" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}sat`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.34" />
          <stop offset="0.18" stopColor="#000" stopOpacity="0" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#000" stopOpacity="0.38" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="404" rx="122" ry="10" fill="#000" opacity="0.28" />
      <rect x="34" y="44" width="232" height="354" rx="16" fill={color} />
      <rect x="34" y="44" width="232" height="354" rx="16" fill={`url(#${uid}sat)`} />
      <line x1="34" y1="74" x2="266" y2="74" stroke="#000" strokeOpacity="0.25" strokeWidth="2" />
      <circle cx="150" cy="108" r="14" fill="none" stroke="var(--as-cream)" strokeOpacity="0.45" strokeWidth="2" />
      <circle cx="150" cy="108" r="5" fill="var(--as-cream)" />
      <g color="var(--as-cream)" fill="var(--as-cream)">
        <text x="150" y="188" textAnchor="middle" className="as-pack-word" fontSize="34">
          AIRSENSE
        </text>
        <rect x="80" y="204" width="140" height="1.4" />
        <text x="150" y="228" textAnchor="middle" className="as-pack-sm">
          {name.toUpperCase()}
        </text>
        <text x="150" y="246" textAnchor="middle" className="as-pack-xs">
          {sub.toUpperCase()}
        </text>
        <path d="M68 334L124 274L142 290L178 260L232 334" fill="none" stroke="var(--as-cream)" strokeWidth="1.6" />
        <path d="M60 334H240" stroke="var(--as-cream)" strokeWidth="1.6" />
        <text x="150" y="368" textAnchor="middle" className="as-pack-sm">
          {badgeText}
        </text>
      </g>
    </svg>
  );
}

function SpectralCartridge({ color, label }: { color: string; label: string }) {
  return (
    <svg className="as-fan-card" viewBox="0 0 80 420" aria-hidden="true">
      <rect x="8" y="14" width="64" height="392" rx="10" fill={color} />
      <rect x="8" y="14" width="14" height="392" rx="6" fill="#fff" opacity="0.14" />
      <rect x="56" y="14" width="16" height="392" rx="6" fill="#000" opacity="0.18" />
      <path d="M8 38H72M8 382H72" stroke="#fff" strokeOpacity="0.35" strokeDasharray="3 3" />
      <circle cx="40" cy="68" r="10" fill="none" stroke="#F5ECE1" strokeWidth="2" opacity="0.7" />
      <circle cx="40" cy="68" r="3.5" fill="#F5ECE1" />
      <text x="40" y="220" transform="rotate(-90 40 220)" textAnchor="middle" className="as-stick-word" fill="#F5ECE1">
        AIRSENSE
      </text>
      <text x="40" y="346" transform="rotate(-90 40 346)" textAnchor="middle" className="as-pack-xs" fill="#F5ECE1">
        {label.toUpperCase()}
      </text>
    </svg>
  );
}

const PATTERNS: { [k: string]: { w: number; h: number; d: string; fill?: boolean } } = {
  chevron: { w: 60, h: 34, d: 'M0 30L30 6L60 30M0 34L30 10L60 34' },
  wave: { w: 80, h: 28, d: 'M0 14C10 2 30 2 40 14S70 26 80 14' },
  check: { w: 44, h: 44, d: 'M3 3h18v18H3ZM25 25h16v16H25Z', fill: true },
  diamond: { w: 40, h: 52, d: 'M20 4L36 26L20 48L4 26Z' },
  scale: { w: 44, h: 26, d: 'M0 26a22 22 0 0 1 44 0M-22 13a22 22 0 0 1 44 0M22 13a22 22 0 0 1 44 0' },
  dots: { w: 24, h: 24, d: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z', fill: true },
};

function CardPattern({ name, uid }: { name: string; uid: string }) {
  const p = PATTERNS[name];
  if (!p) return null;
  return (
    <svg className="as-fcard-pat" aria-hidden="true">
      <defs>
        <pattern id={uid} width={p.w} height={p.h} patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
          <path
            d={p.d}
            fill={p.fill ? 'rgba(255,255,255,.22)' : 'none'}
            stroke={p.fill ? 'none' : 'rgba(255,255,255,.32)'}
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${uid})`} />
    </svg>
  );
}

const STEP_PATHS: Record<string, string> = {
  orbit: 'M60 22a38 38 0 1 0 38 38M60 34a26 26 0 1 1-26 26M60 60m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M24 24l18 18M78 78l18 18',
  filter: 'M20 26h80l-30 34v34l-20 8V60Z',
  sync: 'M24 72c12-18 24-18 36 0s24 18 36 0M24 48c12-18 24-18 36 0s24 18 36 0M60 20v80',
  wind: 'M18 44h62a10 10 0 1 0-10-10M18 62h82a10 10 0 1 1-10 10M18 80h46a8 8 0 1 1-8 8',
  model: 'M60 18L98 40v40L60 102 22 80V40Z M60 18v84 M22 40l76 40 M98 40L22 80',
  dispatch: 'M20 60l24 24L100 32M22 30h24M22 90h36',
};

function PipelineIcon({ name }: { name: string }) {
  return (
    <svg className="as-step-icon" viewBox="0 0 120 120" aria-hidden="true">
      <path
        d={STEP_PATHS[name] || STEP_PATHS.orbit}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Interactive Optical Absorption Chamber SVG (replaces ceramic coffee cup with scientific spectrometry cell). */
function ChamberArt({ uid, sampled }: { uid: string; sampled: boolean }) {
  const fillY = sampled ? 98 : 244;
  return (
    <svg className="as-cup" viewBox="0 0 260 300" aria-hidden="true">
      <defs>
        <clipPath id={`${uid}chamber`}>
          <path d="M44 96H216L198 228C196 244 184 252 168 252H92C76 252 64 244 62 228Z" />
        </clipPath>
        <linearGradient id={`${uid}glass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#261D19" />
          <stop offset="0.35" stopColor="#3B2D26" />
          <stop offset="1" stopColor="#1B1411" />
        </linearGradient>
      </defs>
      <ellipse cx="130" cy="264" rx="92" ry="16" fill="#000" opacity="0.32" />
      <g className="as-pour" opacity="0">
        <rect x="98" y="14" width="64" height="52" rx="6" fill="var(--blend)" />
        <path d="M126 66h8l24 56h-56Z" fill="var(--blend)" opacity="0.35" />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <circle
            key={k}
            className="as-granule"
            cx={118 + (k % 3) * 12}
            cy={74 + (k % 2) * 8}
            r="3"
            fill="var(--blend)"
          />
        ))}
      </g>
      <path d="M36 96H224L204 234C201 252 187 262 169 262H91C73 262 59 252 56 234Z" fill={`url(#${uid}glass)`} />
      <g clipPath={`url(#${uid}chamber)`}>
        <rect className="as-liquid" x="30" y={fillY} width="200" height="164" fill="var(--blend)" opacity="0.72" />
      </g>
      <ellipse
        className="as-surface"
        cx="130"
        cy={sampled ? 98 : 226}
        rx={sampled ? 84 : 50}
        ry={sampled ? 14 : 6}
        fill="var(--fill)"
        opacity={sampled ? 1 : 0}
      />
      <ellipse cx="130" cy="96" rx="94" ry="18" fill="none" stroke="#F5ECE1" strokeWidth="2.5" opacity="0.88" />
      {/* Calibrated graduation ticks */}
      <path d="M230 130h10M230 164h14M230 198h10M230 232h14" stroke="#F5ECE1" strokeWidth="1.5" opacity="0.4" />
      <g className="as-steam" fill="none" stroke="var(--as-cream)" strokeWidth="2.5" strokeLinecap="round">
        <path d="M98 70c-8-14 8-28 0-42" opacity="0" />
        <path d="M130 64c-8-14 8-28 0-42" opacity="0" />
        <path d="M162 70c-8-14 8-28 0-42" opacity="0" />
      </g>
    </svg>
  );
}
// #endregion

export function AltoAirSenseLanding() {
  const navigate = useNavigate();
  const uid = 'as' + React.useId().replace(/[^a-zA-Z0-9]/g, '');

  const [clouds, setClouds] = React.useState(['', '', '']);
  const [grain, setGrain] = React.useState('');
  const [solid, setSolid] = React.useState(false);
  const [active, setActive] = React.useState('');
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [step, setStep] = React.useState(CORRIDOR_STEPS.length - 1);
  const [intro, setIntro] = React.useState(true);
  const [specOn, setSpecOn] = React.useState(-1);
  const [modality, setModality] = React.useState(0);
  const [sampled, setSampled] = React.useState(false);
  const [sampling, setSampling] = React.useState(false);
  const [email, setEmail] = React.useState('');
  const [mailState, setMailState] = React.useState<'idle' | 'bad' | 'ok'>('idle');
  const [coverageFocus, setCoverageFocus] = React.useState<'surface' | 'orbital'>('orbital');

  // Live telemetry fetched from AirSense services
  const [liveStats, setLiveStats] = React.useState({
    cityCount: 40,
    hotspotCount: 24,
    peakAqi: 248,
    peakCity: 'Delhi',
    peakCh4Ppm: 2.34,
    isDemo: true,
  });

  React.useEffect(() => {
    let activeReq = true;
    Promise.all([aqiService.getAqiObservations(), methaneService.getHotspots()])
      .then(([aqiRes, hsRes]) => {
        if (!activeReq) return;
        const aqiRows = aqiRes.data;
        const hsRows = hsRes.data;
        const topAqi = aqiRows.reduce(
          (best, row) => (row.aqi > best.aqi ? row : best),
          aqiRows[0] ?? { aqi: 248, city: 'Delhi' },
        );
        const topCh4Raw = hsRows.reduce((max, h) => Math.max(max, h.methane_index), 2340);
        const topCh4Ppm = topCh4Raw > 100 ? topCh4Raw / 1000 : topCh4Raw;
        setLiveStats({
          cityCount: aqiRows.length || 40,
          hotspotCount: hsRows.length || 24,
          peakAqi: Math.round(topAqi.aqi),
          peakCity: topAqi.city,
          peakCh4Ppm: Number(topCh4Ppm.toFixed(2)),
          isDemo: aqiRes.isDemo && hsRes.isDemo,
        });
      })
      .catch(() => {
        /* keep calm defaults */
      });
    return () => {
      activeReq = false;
    };
  }, []);

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const ctxRef = React.useRef<gsap.Context | null>(null);
  const stepRef = React.useRef(CORRIDOR_STEPS.length - 1);
  const introRef = React.useRef(true);
  const mapNav = React.useRef<{ go: (i: number) => void } | null>(null);

  useIso(() => {
    setClouds([paintWarmClouds(320, 140, 2, 0.52), paintWarmClouds(360, 160, 11, 0.62), paintWarmClouds(380, 170, 27, 0.72)]);
    setGrain(paintGrain());
  }, []);

  const scrollToSec = (href: string) => {
    const root = rootRef.current;
    if (!root) return false;
    if (href.startsWith('#')) {
      const el = root.querySelector(`[data-sec="${href.slice(1)}"]`) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth' });
        setMenuOpen(false);
        return true;
      }
    }
    return false;
  };

  useIso(() => {
    const root = rootRef.current;
    if (!root) return;
    const q = (s: string) => root.querySelector(s) as HTMLElement | null;
    const qa = (s: string) => Array.from(root.querySelectorAll(s)) as HTMLElement[];
    const cleanups: (() => void)[] = [];

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: q('.as-hero'),
        start: 'bottom top+=72',
        onEnter: () => setSolid(true),
        onLeaveBack: () => setSolid(false),
      });
      for (const sec of qa('[data-nav]')) {
        ScrollTrigger.create({
          trigger: sec,
          start: 'top 50%',
          end: 'bottom 50%',
          onToggle: (self) => self.isActive && setActive(sec.getAttribute('data-nav') || ''),
          onLeaveBack: () => sec.getAttribute('data-nav') === 'corridors' && setActive(''),
        });
      }

      // ---- India basin corridor map with MorphSVG + camera flight ----
      const svg = q('.as-map-svg') as unknown as SVGSVGElement | null;
      const morph = q('.as-map-morph') as unknown as SVGPathElement | null;
      const pin = q('.as-map-pin');
      const stage = q('.as-map-stage');
      const cam = { x: 0, y: 0, w: MAP_W, h: MAP_H };
      const aspect = () => (stage ? stage.clientWidth / Math.max(1, stage.clientHeight) : 16 / 9);
      const camAt = (i: number) => {
        const a = aspect();
        if (i < 0) return cameraFor(INDIA_FULL_GEO.box, a, a < 1 ? 82 : 160, a < 1 ? 2.1 : 2.2);
        const c = cameraFor(CORRIDOR_STEPS[i].box, a, a < 1 ? 58 : 120, a < 1 ? 3.0 : 4.6);
        c[1] += c[3] * (a < 1 ? 0.16 : 0.14);
        return c;
      };
      const apply = () => {
        if (!svg || !stage) return;
        const vb = [cam.x, cam.y, cam.w, cam.h];
        svg.setAttribute('viewBox', vb.map((v) => v.toFixed(2)).join(' '));
        if (morph && pin) {
          const bb = morph.getBBox();
          const [sx, sy] = toScreen(bb.x + bb.width / 2, bb.y + bb.height / 2, vb, stage.clientWidth, stage.clientHeight);
          pin.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`;
        }
      };
      const setCam = (c: number[]) => {
        cam.x = c[0];
        cam.y = c[1];
        cam.w = c[2];
        cam.h = c[3];
        apply();
      };
      const stillMap = (i: number) => {
        const idx = Math.max(0, i);
        if (morph) morph.setAttribute('d', CORRIDOR_STEPS[idx].d);
        gsap.set(morph, { scale: 1, opacity: 1 });
        setCam(camAt(idx));
      };

      const mm = gsap.matchMedia();
      mm.add(REDUCE_MQ, () => {
        stillMap(stepRef.current);
        mapNav.current = {
          go: (i) => {
            stepRef.current = i;
            setStep(i);
            setIntro(false);
            stillMap(i);
          },
        };
        const onResize = () => stillMap(stepRef.current);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
      });

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // ---- ACT 1: Stratospheric Descent (5,400 m -> 216 m mixing height) ----
        const altEls = qa('[data-alt]');
        const marker = q('.as-hud-mark');
        const peakAlt = 5400;
        const surfaceAlt = 216;
        const writeAlt = (p: number) => {
          const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          const v = groupThousands(peakAlt - (peakAlt - surfaceAlt) * e);
          for (const el of altEls) el.textContent = v;
          if (marker) marker.style.transform = `translateY(${(e * 100).toFixed(2)}%)`;
        };
        gsap.from(qa('.as-hero-char'), { yPercent: 110, opacity: 0, duration: 1.05, ease: 'power4.out', stagger: 0.03, delay: 0.12 });
        const scene = qa('.as-peak, .as-far, .as-sun');
        gsap.from(q('.as-peak'), { yPercent: 6, scale: 1.04, duration: 1.6, ease: 'power3.out' });
        gsap.from(q('.as-hud-read'), { opacity: 0, x: 20, duration: 1, delay: 0.7, ease: 'power3.out' });

        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: { trigger: q('.as-hero'), start: 'top top', end: 'bottom bottom', scrub: 0.7 },
          onUpdate: () => writeAlt(Math.min(1, Math.max(0, (tl.time() - 0.6) / 5.4))),
        });
        tl.to(q('.as-hero-title'), { yPercent: -60, opacity: 0, duration: 2.2, ease: 'power1.in' }, 0.6)
          .to(q('.as-hero-cue'), { opacity: 0, duration: 0.6 }, 0)
          .fromTo(q('.as-cloud-back'), { yPercent: 6 }, { yPercent: -60, duration: 5.5 }, 0)
          .fromTo(q('.as-cloud-mid'), { yPercent: 28 }, { yPercent: -70, duration: 5.5 }, 0)
          .fromTo(q('.as-cloud-front'), { yPercent: 62, scale: 1 }, { yPercent: -40, scale: 1.6, duration: 5.5 }, 0)
          .to(q('.as-veil'), { opacity: 1, duration: 1.6, ease: 'power1.in' }, 2.4)
          .fromTo(q('.as-alt-cap'), { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.2, ease: 'power2.out' }, 3.4)
          .set(scene, { opacity: 0 }, 4.6)
          .set(qa('.as-cloud'), { opacity: 0 }, 4.6)
          .set(q('.as-field'), { opacity: 1 }, 4.6)
          .to(q('.as-alt-cap'), { opacity: 0, y: -50, duration: 1, ease: 'power2.in' }, 5.6)
          .fromTo(q('.as-field'), { yPercent: 55, scale: 1.25 }, { yPercent: 0, scale: 1, duration: 2.8, ease: 'power2.out' }, 5.2)
          .to(q('.as-veil'), { opacity: 0, duration: 1.8, ease: 'power1.out' }, 5.4)
          .fromTo(q('.as-field-cap'), { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, 7.2)
          .to(q('.as-hud'), { color: '#F5ECE1', duration: 0.6 }, 5.4)
          .to({}, { duration: 1.6 }, 8.2);
        tl.to(q('.as-peak'), { yPercent: -16, scale: 1.4, duration: 5.5 }, 0)
          .to(q('.as-far'), { yPercent: -9, duration: 5.5 }, 0)
          .to(q('.as-sun'), { yPercent: -60, duration: 5.5 }, 0);
        writeAlt(0);

        // ---- ACT 2: Watch Year & Pointer-Reactive Cluster ----
        gsap.from(qa('.as-crop-char'), {
          yPercent: 105,
          duration: 1,
          ease: 'power4.out',
          stagger: 0.04,
          scrollTrigger: { trigger: q('.as-crop'), start: 'top 70%' },
        });
        gsap.fromTo(
          q('.as-cluster-wrap'),
          { scale: 0.5, rotate: -26, yPercent: 36 },
          { scale: 1, rotate: 0, yPercent: 0, ease: 'none', scrollTrigger: { trigger: q('.as-crop'), start: 'top 90%', end: 'center 50%', scrub: 0.8 } },
        );
        gsap.fromTo(q('.as-disc'), { scale: 0 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: q('.as-crop'), start: 'top 80%', end: 'center 55%', scrub: 0.6 } });
        gsap.from(qa('.as-cluster .as-sphere'), {
          scale: 0,
          transformOrigin: '50% 50%',
          duration: 0.7,
          ease: 'back.out(2)',
          stagger: 0.07,
          scrollTrigger: { trigger: q('.as-crop'), start: 'top 55%' },
        });
        const crop = q('.as-crop');
        const wrap = q('.as-cluster-lean');
        if (crop && wrap && window.matchMedia('(pointer: fine)').matches) {
          const qx = gsap.quickTo(wrap, 'x', { duration: 0.9, ease: 'power3.out' });
          const qy = gsap.quickTo(wrap, 'y', { duration: 0.9, ease: 'power3.out' });
          const qr = gsap.quickTo(wrap, 'rotate', { duration: 1.2, ease: 'power3.out' });
          const onMove = (e: PointerEvent) => {
            const r = crop.getBoundingClientRect();
            const nx = (e.clientX - r.left) / r.width - 0.5;
            const ny = (e.clientY - r.top) / r.height - 0.5;
            qx(nx * 44);
            qy(ny * 28);
            qr(nx * 9);
          };
          const onLeave = () => {
            qx(0);
            qy(0);
            qr(0);
          };
          crop.addEventListener('pointermove', onMove);
          crop.addEventListener('pointerleave', onLeave);
          cleanups.push(() => {
            crop.removeEventListener('pointermove', onMove);
            crop.removeEventListener('pointerleave', onLeave);
          });
        }

        // ---- ACT 3: India Corridor Map ----
        if (svg && morph && stage) {
          morph.setAttribute('d', CORRIDOR_STEPS[0].d);
          gsap.set(morph, { scale: 0.92, opacity: 0, transformOrigin: '50% 50%' });
          setCam(camAt(-1));
          stepRef.current = -1;
          setStep(-1);
          introRef.current = true;
          setIntro(true);
          const arrivals: number[] = [];
          const mt = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onUpdate: () => syncStep() });
          mt.to({}, { duration: 0.7 });
          for (let i = 0; i < CORRIDOR_STEPS.length; i++) {
            if (i === 0) {
              mt.to(cam, { x: () => camAt(0)[0], y: () => camAt(0)[1], w: () => camAt(0)[2], h: () => camAt(0)[3], duration: 1.1, onUpdate: apply });
              mt.to(morph, { scale: 1, opacity: 1, duration: 0.6, ease: 'back.out(1.6)' }, '-=0.5');
            } else {
              const at = mt.duration();
              const mid = () => {
                const a = camAt(i - 1);
                const b = camAt(i);
                const w = Math.max(a[2], b[2], Math.abs(b[0] - a[0]) * 1.45);
                const h = w / aspect();
                return [(a[0] + a[2] / 2 + b[0] + b[2] / 2) / 2 - w / 2, (a[1] + a[3] / 2 + b[1] + b[3] / 2) / 2 - h / 2, w, h];
              };
              mt.to(cam, { x: () => mid()[0], y: () => mid()[1], w: () => mid()[2], h: () => mid()[3], duration: 0.55, ease: 'power2.in', onUpdate: apply }, at);
              mt.to(cam, { x: () => camAt(i)[0], y: () => camAt(i)[1], w: () => camAt(i)[2], h: () => camAt(i)[3], duration: 0.7, ease: 'power2.out', onUpdate: apply });
              mt.to(morph, { morphSVG: { shape: CORRIDOR_STEPS[i].d, type: 'rotational' }, duration: 1.15, ease: 'power1.inOut', onUpdate: apply }, at + 0.05);
            }
            arrivals.push(mt.duration());
            mt.to({}, { duration: 0.9 });
          }
          const st = ScrollTrigger.create({
            trigger: q('.as-origins'),
            start: 'top top',
            end: 'bottom bottom',
            animation: mt,
            scrub: 0.8,
            invalidateOnRefresh: true,
          });
          function syncStep() {
            const t = mt.time();
            let i = -1;
            for (let k = 0; k < arrivals.length; k++) if (t >= arrivals[k] - (k === 0 ? 0.75 : 0.62)) i = k;
            const lead = t < 0.75;
            if (lead !== introRef.current) {
              introRef.current = lead;
              setIntro(lead);
            }
            if (i !== stepRef.current) {
              stepRef.current = i;
              setStep(i);
            }
          }
          mapNav.current = {
            go: (i) => {
              const top = st.start + ((arrivals[i] + 0.25) / mt.duration()) * (st.end - st.start);
              window.scrollTo({ top, behavior: 'smooth' });
            },
          };
          const onResize = () => apply();
          window.addEventListener('resize', onResize);
          cleanups.push(() => window.removeEventListener('resize', onResize));
        }

        // ---- ACT 4: Expanding Type, Tilt Cards, Floating Pollutant Deck ----
        for (const el of qa('.as-display')) {
          gsap.from(el.querySelectorAll('.as-display-char'), {
            yPercent: 110,
            duration: 1.1,
            ease: 'power4.out',
            stagger: 0.045,
            scrollTrigger: { trigger: el, start: 'top 82%' },
          });
          gsap.fromTo(el, { letterSpacing: '0.12em' }, { letterSpacing: '0em', ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom 42%', scrub: 0.8 } });
        }
        for (const slot of qa('[data-float]')) {
          const i = Number(slot.getAttribute('data-float'));
          ScrollTrigger.create({ trigger: slot, start: 'top 58%', end: 'bottom 42%', onToggle: (self) => self.isActive && setSpecOn(i) });
        }

        // Laptop/desktop-only spatial parallax & vertical-to-horizontal pipeline scrub (>= 768px)
        mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
          for (const slot of qa('[data-float]')) {
            const sp = Number(slot.getAttribute('data-speed')) || 1;
            const card = slot.firstElementChild as HTMLElement | null;
            gsap.fromTo(slot, { y: 105 * sp }, { y: -105 * sp, ease: 'none', scrollTrigger: { trigger: slot, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
            if (card) gsap.fromTo(card, { rotate: slot.classList.contains('is-l') ? -7 : 7 }, { rotate: slot.classList.contains('is-l') ? 4 : -4, ease: 'none', scrollTrigger: { trigger: slot, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
          }

          const track = q('.as-strip-track');
          const stripStage = q('.as-strip-stage');
          if (track && stripStage) {
            gsap.to(track, {
              x: () => -Math.max(0, track.scrollWidth - stripStage.clientWidth),
              ease: 'none',
              scrollTrigger: { trigger: q('.as-strip'), start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true },
            });
            gsap.fromTo(q('.as-strip-bar i'), { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: q('.as-strip'), start: 'top top', end: 'bottom bottom', scrub: 0.6 } });
          }
        });

        gsap.from(qa('.as-pack'), {
          y: 110,
          rotate: (i: number) => (i % 2 ? 7 : -7),
          opacity: 0,
          duration: 1.15,
          ease: 'power3.out',
          stagger: 0.14,
          clearProps: 'transform,opacity',
          scrollTrigger: { trigger: q('.as-packs'), start: 'top 80%' },
        });
        for (const card of qa('.as-pack')) {
          const art = card.querySelector('.as-pack-tilt') as HTMLElement | null;
          if (!art || !window.matchMedia('(pointer: fine)').matches) continue;
          const rx = gsap.quickTo(art, 'rotationX', { duration: 0.6, ease: 'power3.out' });
          const ry = gsap.quickTo(art, 'rotationY', { duration: 0.6, ease: 'power3.out' });
          const onMove = (e: PointerEvent) => {
            const r = card.getBoundingClientRect();
            ry(((e.clientX - r.left) / r.width - 0.5) * 26);
            rx(-((e.clientY - r.top) / r.height - 0.5) * 18);
            card.style.setProperty('--gx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
          };
          const onLeave = () => {
            rx(0);
            ry(0);
          };
          card.addEventListener('pointermove', onMove);
          card.addEventListener('pointerleave', onLeave);
          cleanups.push(() => {
            card.removeEventListener('pointermove', onMove);
            card.removeEventListener('pointerleave', onLeave);
          });
        }
        gsap.from(q('.as-iris-spin'), { rotate: -220, ease: 'none', scrollTrigger: { trigger: q('.as-bean-lead'), start: 'top bottom', end: 'bottom top', scrub: 1 } });

        // ---- ACT 6: Spectral Cartridge Fan ----
        gsap.from(qa('.as-fan-stick'), {
          y: 200,
          rotate: 0,
          opacity: 0,
          duration: 1.15,
          ease: 'power3.out',
          stagger: 0.1,
          scrollTrigger: { trigger: q('.as-fan'), start: 'top 80%' },
          clearProps: 'transform,opacity',
        });

        // ---- ACT 7: Comparison & Footer Self-Drawing Signal Mark ----
        gsap.from(qa('.as-cmp-art'), { y: 80, rotate: (i: number) => (i ? 6 : -6), opacity: 0, duration: 1.05, ease: 'power3.out', stagger: 0.12, scrollTrigger: { trigger: q('.as-compare'), start: 'top 80%' } });
        gsap.from(qa('.as-cmp-table > div'), { opacity: 0, y: 14, duration: 0.6, ease: 'power2.out', stagger: 0.06, scrollTrigger: { trigger: q('.as-cmp-table'), start: 'top 85%' } });
        gsap.from(q('.as-lot-bar i'), { scaleX: 0, duration: 1.6, ease: 'power3.inOut', scrollTrigger: { trigger: q('.as-lot'), start: 'top 85%' } });

        const outline = q('.as-foot-outline') as unknown as SVGPathElement | null;
        if (outline) {
          const len = outline.getTotalLength();
          gsap.set(outline, { strokeDasharray: len, strokeDashoffset: len });
          const ft = gsap.timeline({ scrollTrigger: { trigger: q('.as-foot'), start: 'top 78%' } });
          ft.to(outline, { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut' })
            .from(qa('.as-foot-arc'), { opacity: 0, scale: 0.88, stagger: 0.12, duration: 0.65, transformOrigin: 'center' }, '-=0.6');
        }

        for (const el of qa('[data-rise]')) {
          gsap.from(el, { y: 46, opacity: 0, duration: 0.95, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
        }
      });
    }, root);

    ctxRef.current = ctx;
    const refresh = () => ScrollTrigger.refresh();
    const t = window.setTimeout(refresh, 350);
    document.fonts?.ready.then(refresh).catch(() => {});

    return () => {
      window.clearTimeout(t);
      for (const fn of cleanups) fn();
      ctx.revert();
      ctxRef.current = null;
      mapNav.current = null;
    };
  }, []);

  const runSampleSweep = () => {
    const root = rootRef.current;
    if (!root || sampling) return;
    const liquid = root.querySelector('.as-liquid');
    const surface = root.querySelector('.as-surface');
    const pour = root.querySelector('.as-pour');
    const grains = root.querySelectorAll('.as-granule');
    const steam = root.querySelectorAll('.as-steam path');
    if (prefersReduced() || !ctxRef.current) {
      gsap.set(liquid, { attr: { y: 98 } });
      gsap.set(surface, { attr: { cy: 98, rx: 84, ry: 14 }, opacity: 1 });
      setSampled(true);
      return;
    }
    setSampling(true);
    ctxRef.current.add(() => {
      const tl = gsap.timeline();
      tl.set(liquid, { attr: { y: 244 } })
        .set(surface, { attr: { cy: 226, rx: 50, ry: 6 }, opacity: 1 })
        .set(steam, { opacity: 0 })
        .fromTo(pour, { opacity: 0, y: -36 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' })
        .fromTo(grains, { y: 0, opacity: 0 }, { y: 112, opacity: 1, duration: 0.5, ease: 'power2.in', stagger: { each: 0.05, repeat: 1 } }, '-=0.1')
        .to(grains, { opacity: 0, duration: 0.15 })
        .to(pour, { opacity: 0, y: -40, duration: 0.35, ease: 'power2.in' })
        .to(liquid, { attr: { y: 98 }, duration: 1.15, ease: 'power2.out' }, '-=0.25')
        .to(surface, { attr: { cy: 98, rx: 84, ry: 14 }, duration: 1.15, ease: 'power2.out' }, '<')
        .call(() => {
          setSampling(false);
          setSampled(true);
        })
        .fromTo(steam, { opacity: 0, y: 10 }, { opacity: 0.65, y: -16, duration: 1.2, stagger: 0.22, ease: 'sine.out' }, '-=0.4')
        .to(steam, { opacity: 0, y: -38, duration: 1.0, stagger: 0.22 });
    });
  };

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) {
      setMailState('bad');
      return;
    }
    setMailState('ok');
  };

  const chars = (text: string, cls: string) =>
    Array.from(text).map((ch, i) => (
      <span key={i} className={cls} aria-hidden="true">
        {ch === ' ' ? '\u00A0' : ch}
      </span>
    ));

  const curCorridor = step >= 0 ? CORRIDOR_STEPS[step] : null;
  const curModality = TELEMETRY_MODALITIES[modality];
  const curSpecCard: SpectralCard | null = specOn >= 0 ? SPECTRAL_CARDS[specOn] : null;
  const coveragePct = coverageFocus === 'orbital' ? 0.92 : 0.78;

  const rootStyle = {
    '--h': '100svh',
    '--as-accent': '#D7291F',
    '--as-cream': '#F5ECE1',
    '--as-brown': '#2A1C16',
    '--as-deep': '#191210',
    '--as-ink': '#0E0D0D',
    '--as-crop': '#14261B',
    '--as-disc': '#E9A63C',
    '--as-skyTop': '#0A0808',
    '--as-skyBottom': '#2B1D17',
    '--as-peak': '#6B564B',
    '--as-peakShade': '#2B201B',
    '--as-ridge': '#43332B',
    '--as-leaf': '#507238',
    '--as-leafDark': '#1A2B18',
    '--as-sans': 'var(--font-body)',
    '--as-display': 'var(--font-display)',
    '--as-mono': 'var(--font-mono)',
    '--as-grain': grain ? `url(${grain})` : 'none',
  } as React.CSSProperties;

  return (
    <div ref={rootRef} className="as-root" style={rootStyle}>
      <style>{LANDING_CSS}</style>
      <div className="as-page">
        {/* ---- Sticky Header ---- */}
        <header className={`as-head${solid ? ' is-solid' : ''}`}>
          <a
            className="as-logo"
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSec('#top');
            }}
            aria-label="AirSense Home"
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="as-logo-mark" aria-hidden="true">
              <circle cx="7" cy="17" r="2.2" fill="currentColor" />
              <path d="M7 12A5 5 0 0 1 12 17" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" opacity="0.48" />
              <path d="M7 8A9 9 0 0 1 16 17" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" opacity="0.72" />
              <path d="M7 4A13 13 0 0 1 20 17" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
            <span>AIRSENSE</span>
          </a>

          <nav className="as-nav" aria-label="Landing Sections">
            {[
              { label: 'Corridors', href: '#corridors' },
              { label: 'Spectra', href: '#spectra' },
              { label: 'Calibrator', href: '#calibrator' },
              { label: 'Network', href: '#network' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                aria-current={active === item.href.slice(1) ? 'true' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSec(item.href);
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="as-head-end">
            <button type="button" className="as-ghost-link" onClick={() => navigate('/map')}>
              Plume Map
            </button>
            <button type="button" className="as-pill" onClick={() => navigate('/dashboard')}>
              <span>Console</span>
              <b>{liveStats.cityCount}</b>
            </button>
            <button
              type="button"
              className="as-burger"
              aria-expanded={menuOpen}
              aria-label="Toggle Menu"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <i />
              <i />
            </button>
          </div>

          <div className="as-menu" hidden={!menuOpen}>
            {[
              { label: 'Corridors', href: '#corridors' },
              { label: 'Spectra', href: '#spectra' },
              { label: 'Calibrator', href: '#calibrator' },
              { label: 'Network', href: '#network' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSec(item.href);
                }}
              >
                {item.label}
              </a>
            ))}
            <button type="button" onClick={() => navigate('/map')}>
              Live Plume Map
            </button>
            <button type="button" onClick={() => navigate('/dashboard')}>
              Open Observatory
            </button>
          </div>
        </header>

        {/* ---- ACT 1: Stratospheric Descent ---- */}
        <section className="as-hero" data-sec="top" aria-label="AirSense India Atmospheric Descent">
          <div className="as-hero-stage">
            <div className="as-sky" />
            <Stars />
            <div className="as-sun" />
            <FarRidge uid={uid} />

            <div className="as-cloud as-cloud-back" style={{ opacity: clouds[0] ? 0.85 : 0 }}>
              <i style={{ backgroundImage: clouds[0] ? `url(${clouds[0]})` : undefined }} />
            </div>

            <PeakArt uid={uid} />

            <h1 className="as-hero-title" aria-label="India Airshed">
              <span className="as-line">{chars('INDIA', 'as-hero-char')}</span>
              <span className="as-line">{chars('AIRSHED', 'as-hero-char')}</span>
            </h1>

            <div className="as-cloud as-cloud-mid" style={{ opacity: clouds[1] ? 0.94 : 0 }}>
              <i style={{ backgroundImage: clouds[1] ? `url(${clouds[1]})` : undefined }} />
            </div>
            <div className="as-cloud as-cloud-front" style={{ opacity: clouds[2] ? 0.96 : 0 }}>
              <i style={{ backgroundImage: clouds[2] ? `url(${clouds[2]})` : undefined }} />
            </div>

            <div className="as-field">
              <BasinFieldArt uid={uid} />
            </div>

            <div className="as-veil" />

            <div className="as-alt-cap">
              <p className="as-alt-label">Mixing Layer Altitude</p>
              <p className="as-alt-big">
                <span data-alt>216</span>
                <small>m</small>
              </p>
              <p className="as-alt-soil">Methane & particulate boundary trapping active</p>
            </div>

            <div className="as-field-cap">
              <p className="as-eyebrow">Indo-Gangetic Basin · 216 m ASL</p>
              <p>
                Satellite SWIR plumes synced with {liveStats.cityCount} ground stations across India. Every anomalous rise is mapped with explicit data provenance.
              </p>
              <div className="as-hero-actions">
                <button type="button" className="as-btn" onClick={() => navigate('/dashboard')}>
                  Open Live Observatory <ArrowUpRight className="w-4 h-4 ml-1" />
                </button>
                <button type="button" className="as-btn as-btn-line" onClick={() => navigate('/map')}>
                  Inspect Plume Map
                </button>
              </div>
            </div>

            <div className="as-hud" aria-hidden="true">
              <div className="as-hud-scale">
                <span>5,400</span>
                <div className="as-hud-rail">
                  <i className="as-hud-mark" />
                </div>
                <span>216</span>
              </div>
              <div className="as-hud-read">
                <span>
                  <b data-alt>5,400</b> m
                </span>
                <small>SWIR / Surface Scan</small>
                <small>28.61° N · 77.21° E</small>
              </div>
            </div>

            <div className="as-hero-cue" aria-hidden="true">
              <span>Scroll to descend</span>
              <i />
            </div>
            <div className="as-grain" />
          </div>
        </section>

        {/* ---- ACT 2: Watch Year & Pointer-Reactive Aerosol Cluster ---- */}
        <section className="as-crop" data-sec="watch">
          <div className="as-crop-stage">
            <span className="as-disc" aria-hidden="true" />
            <h2 className="as-crop-title" aria-label="2026 Watch">
              <span className="as-line">{chars('2026', 'as-crop-char')}</span>
              <span className="as-line">{chars('WATCH', 'as-crop-char')}</span>
            </h2>
            <span className="as-cluster-wrap" aria-hidden="true">
              <span className="as-cluster-lean">
                <PlumeClusterArt uid={uid} />
              </span>
            </span>
          </div>
          <p className="as-crop-body" data-rise>
            Peak CH₄ anomalies tracked across landfills, coalbelts, and agricultural basins — paired directly with live Open-Meteo and CPCB city airshed chemistry.
          </p>
          <dl className="as-crop-stats" data-rise>
            <div>
              <dt>Peak City AQI · {liveStats.peakCity}</dt>
              <dd>{liveStats.peakAqi} Index</dd>
            </div>
            <div>
              <dt>Peak CH₄ Anomaly</dt>
              <dd>{liveStats.peakCh4Ppm.toFixed(2)} ppm</dd>
            </div>
            <div>
              <dt>Active Monitoring Grid</dt>
              <dd>
                {liveStats.hotspotCount} Sites · {liveStats.cityCount} Cities
              </dd>
            </div>
          </dl>
        </section>

        {/* ---- ACT 3: India Basin Corridor Map (MorphSVG + Camera Flight) ---- */}
        <section
          className="as-origins"
          data-sec="corridors"
          data-nav="corridors"
          style={{ '--steps': CORRIDOR_STEPS.length } as React.CSSProperties}
          aria-label="Corridor Monitoring Route"
        >
          <div className="as-map-stage">
            <svg className="as-map-svg" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <path className="as-map-land" d={WORLD_LAND_PATH} />
              <path className="as-map-india" d={INDIA_FULL_GEO.d} />
              {CORRIDOR_STEPS.map((s, i) => (
                <path key={s.id} className={`as-map-ghost${i === step ? ' is-on' : ''}`} d={s.d} />
              ))}
              <path className="as-map-morph" d={CORRIDOR_STEPS[Math.max(0, step)].d} />
            </svg>
            <div className="as-map-pin" aria-hidden="true" style={{ opacity: step >= 0 ? 1 : 0 }}>
              <i />
              <i />
            </div>
            <div className="as-map-shade" />

            <div className={`as-map-intro${intro ? ' is-on' : ''}`}>
              <p className="as-map-kicker">
                <Radio className="w-4 h-4 text-[var(--as-accent)]" /> Three Primary Emission Belts
              </p>
              <h2>Tracked to the basin.</h2>
              <p>Scroll to fly the telemetry camera across northern inversions, eastern coalbeds, and western refining corridors.</p>
            </div>

            {CORRIDOR_STEPS.map((s, i) => (
              <article key={s.id} className={`as-map-cap${i === step ? ' is-on' : ''}`} aria-hidden={i !== step}>
                <p className="as-map-year">{s.year}</p>
                <h3>{s.name}</h3>
                <p className="as-map-meta">
                  {s.region} · {s.altitude} · {s.sensor}
                </p>
                <p className="as-map-blurb">{s.blurb}</p>
                <ul>
                  {s.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              </article>
            ))}

            <div className="as-map-years" role="tablist" aria-label="Emission corridors">
              {CORRIDOR_STEPS.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={i === step}
                  className={i === step ? 'is-on' : undefined}
                  onClick={() => mapNav.current?.go(i)}
                >
                  <span>{s.year}</span>
                  <small>{s.name.split(' ')[0]}</small>
                </button>
              ))}
            </div>
            <p className="as-sr" aria-live="polite">
              {curCorridor ? `${curCorridor.year}: ${curCorridor.name}, ${curCorridor.region}` : ''}
            </p>
          </div>
        </section>

        {/* ---- ACT 4: 3D Pointer-Tilt Units + Spectral Float Cards ---- */}
        <section className="as-bean" data-sec="spectra" data-nav="spectra">
          <div className="as-packs">
            <div className="as-pack" onClick={() => navigate('/map')}>
              <div className="as-pack-tilt">
                <ModuleUnitArt
                  kind="satellite"
                  name="Sentinel SWIR"
                  sub="2.3 µm CH₄ Array"
                  badgeText={`${liveStats.hotspotCount} ZONES`}
                  color="#9E3A2A"
                  uid={`${uid}sat`}
                />
                <span className="as-pack-tag">Orbit</span>
              </div>
              <p className="as-pack-cap">
                <b>Methane Plume Field</b>
                <span>Facility &amp; landfill scale</span>
              </p>
            </div>
            <div className="as-pack" onClick={() => navigate('/aqi')}>
              <div className="as-pack-tilt">
                <ModuleUnitArt
                  kind="surface"
                  name="Surface Grid"
                  sub="PM2.5 · PM10 · NO₂"
                  badgeText={`${liveStats.cityCount} CITIES`}
                  color="#8D582C"
                  uid={`${uid}surf`}
                />
                <span className="as-pack-tag">Live</span>
              </div>
              <p className="as-pack-cap">
                <b>CPCB Ground Telemetry</b>
                <span>Hourly urban chemistry</span>
              </p>
            </div>
          </div>

          <p className="as-pack-note" data-rise>
            Pointer-tilt hardware telemetry cards map directly to real modules inside AirSense. Select any deck card below to isolate that channel.
          </p>

          <div className="as-show">
            <p className="as-show-kicker">Multi-band atmospheric sensing</p>
            <h2 className="as-display" aria-label="ORBITAL SPECTRA">
              <span className="as-line">{chars('ORBITAL', 'as-display-char')}</span>
              <span className="as-line">{chars('SPECTRA', 'as-display-char')}</span>
            </h2>
            <p className="as-show-sub" data-rise>
              Thermal stability, backscatter absorption, and ground aerosol indices unified without generic filler.
            </p>
          </div>

          <div className="as-bean-lead" data-rise>
            <svg className="as-iris-spin" viewBox="0 0 40 40" aria-hidden="true">
              <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray="6 4" />
              <circle cx="20" cy="20" r="6" fill="currentColor" />
            </svg>
            <p className="as-bean-year">2026</p>
            <p className="as-lead">Five signals tracked across every basin</p>
          </div>

          <div className="as-float">
            <div className="as-float-cap" aria-live="polite">
              <div className={`as-float-sticky${curSpecCard ? ' is-on' : ''}`}>
                {curSpecCard && (
                  <div key={specOn}>
                    <p className="as-float-label">{curSpecCard.label}</p>
                    <p className="as-float-name">{curSpecCard.name}</p>
                    <p className="as-float-body">{curSpecCard.body}</p>
                  </div>
                )}
              </div>
            </div>
            {SPECTRAL_CARDS.map((card, i) => (
              <div
                key={card.label + i}
                className={`as-float-slot${i % 2 ? ' is-l' : ' is-r'}`}
                data-float={i}
                data-speed={[0.65, 1.25, 0.9, 1.4, 0.75][i % 5]}
              >
                <button
                  type="button"
                  className={`as-fcard${specOn === i ? ' is-on' : ''}`}
                  style={{ '--c': card.color, '--ink': card.ink || '#1A110C' } as React.CSSProperties}
                  aria-pressed={specOn === i}
                  onClick={() => {
                    setSpecOn(i);
                    if (card.modalityIndex !== undefined) setModality(card.modalityIndex);
                  }}
                >
                  <CardPattern name={card.pattern} uid={`${uid}pat${i}`} />
                  <span className="as-fcard-label">{card.label}</span>
                  <span className="as-fcard-name">{card.name}</span>
                  <span className="as-fcard-body">{card.body}</span>
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* ---- ACT 5: Horizontal Scrubbed Ingestion Pipeline ---- */}
        <section className="as-strip" data-sec="process" aria-label="Telemetry Pipeline">
          <div className="as-strip-stage">
            <div className="as-strip-head">
              <h2>From photon pass to station alert</h2>
              <p>Six verified stages turn raw SWIR backscatter and surface chemistry into auditable spatial telemetry.</p>
              <div className="as-strip-bar" aria-hidden="true">
                <i />
              </div>
            </div>
            <ol className="as-strip-track">
              {PIPELINE_STEPS.map((s, i) => (
                <li key={s.title} className="as-step" data-tone={s.tone}>
                  <div className="as-step-pic">
                    <PipelineIcon name={s.icon} />
                    <span className="as-step-n">{String(i + 1).padStart(2, '0')}</span>
                  </div>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                  <b>{s.stat}</b>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---- ACT 6: Interactive Spectral Calibrator Chamber ---- */}
        <section
          className="as-stick"
          data-sec="calibrator"
          data-nav="calibrator"
          style={{ '--blend': curModality.color, '--fill': curModality.fillHex } as React.CSSProperties}
        >
          <div className="as-show">
            <p className="as-show-pill">Optical absorption simulator</p>
            <h2 className="as-display as-display-red" aria-label="SPECTRAL CELL">
              <span className="as-line">{chars('SPECTRAL', 'as-display-char')}</span>
              <span className="as-line">{chars('CHAMBER', 'as-display-char')}</span>
            </h2>
            <p className="as-show-sub" data-rise>
              Pick an atmospheric tracer cartridge, trigger the sampling sweep, and jump directly into the live route.
            </p>
          </div>

          <div className="as-brew-head" data-rise>
            <p className="as-tag">Interactive Calibrator</p>
            <h3>Inspect each channel at mission scale</h3>
          </div>

          <div className="as-brew">
            <div className="as-fan" aria-hidden="true">
              <div className="as-fan-disc" />
              {TELEMETRY_MODALITIES.map((m, i) => {
                const off = i - (TELEMETRY_MODALITIES.length - 1) / 2;
                return (
                  <div
                    key={m.name}
                    className={`as-fan-stick${i === modality ? ' is-on' : ''}`}
                    style={{ '--off': off, zIndex: 10 - Math.abs(off) } as React.CSSProperties}
                    onClick={() => setModality(i)}
                  >
                    <SpectralCartridge color={m.color} label={m.shortLabel} />
                  </div>
                );
              })}
            </div>

            <div className="as-brew-panel">
              <div className="as-blends" role="radiogroup" aria-label="Telemetry channel">
                {TELEMETRY_MODALITIES.map((m, i) => (
                  <button
                    key={m.name}
                    type="button"
                    role="radio"
                    aria-checked={i === modality}
                    className={i === modality ? 'is-on' : undefined}
                    style={{ '--c': m.color } as React.CSSProperties}
                    onClick={() => setModality(i)}
                  >
                    <i />
                    {m.name}
                  </button>
                ))}
              </div>

              <div className="as-cup-row">
                <ChamberArt uid={uid} sampled={sampled} />
                <div className="as-blend-info">
                  <h3>{curModality.name}</h3>
                  <p>{curModality.notes}</p>
                  <div className="as-strength" aria-label={`Priority intensity ${curModality.intensity} of 5`}>
                    <span>Signal</span>
                    {[1, 2, 3, 4, 5].map((k) => (
                      <i key={k} className={k <= curModality.intensity ? 'is-on' : undefined} />
                    ))}
                  </div>
                  <p className="as-brew-how">{curModality.protocol}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="as-btn" onClick={runSampleSweep} disabled={sampling}>
                      {sampling ? 'Sweeping…' : sampled ? 'Resample Cell' : 'Sample Plume'}
                    </button>
                    <button type="button" className="as-btn as-btn-line" onClick={() => navigate(curModality.route)}>
                      Open {curModality.shortLabel}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---- ACT 7: Architecture Comparison & Action Band ---- */}
        <section className="as-limited" data-sec="network" data-nav="network">
          <div className="as-limited-head" data-rise>
            <p className="as-tag as-tag-line">Unified Platform · {liveStats.isDemo ? 'Live + Reference' : 'Live Network'}</p>
            <h2>
              <span>Surface &amp; Satellite</span>
              <span>One Command Plane</span>
            </h2>
            <p>Combine CPCB city air quality and weather correlations with WebGL plume advection and CSV upload audits.</p>
          </div>

          <div className="as-compare">
            <article className="as-cmp-prod">
              <div className="as-cmp-art" onClick={() => navigate('/aqi')} style={{ cursor: 'pointer' }}>
                <ModuleUnitArt
                  kind="surface"
                  name="Surface"
                  sub="Open-Meteo + CPCB"
                  badgeText={`${liveStats.cityCount} STATIONS`}
                  color="#8D582C"
                  uid={`${uid}cmpsurf`}
                />
              </div>
              <h3>Ground Airshed Monitor</h3>
              <b className="as-price">{liveStats.cityCount} Cities</b>
              <button
                type="button"
                className={`as-btn as-btn-line mt-3${coverageFocus === 'surface' ? ' is-done' : ''}`}
                onClick={() => setCoverageFocus('surface')}
              >
                Inspect Surface Specs
              </button>
            </article>

            <article className="as-cmp-prod is-b">
              <div className="as-cmp-art" onClick={() => navigate('/map')} style={{ cursor: 'pointer' }}>
                <ModuleUnitArt
                  kind="satellite"
                  name="Orbital"
                  sub="Plumes + Attribution"
                  badgeText={`${liveStats.hotspotCount} SITES`}
                  color="#9E3A2A"
                  uid={`${uid}cmporg`}
                />
              </div>
              <h3>Satellite Methane Array</h3>
              <b className="as-price">{liveStats.hotspotCount} Hotspots</b>
              <button
                type="button"
                className={`as-btn as-btn-line mt-3${coverageFocus === 'orbital' ? ' is-done' : ''}`}
                onClick={() => setCoverageFocus('orbital')}
              >
                Inspect Orbital Specs
              </button>
            </article>

            <dl className="as-cmp-table">
              {[
                ['Tracers', 'PM2.5 · PM10 · NO₂ · O₃', 'CH₄ · Source plumes'],
                ['Cadence', 'Hourly weather & AQI', '24h / 7d / 30d anomaly'],
                ['Correlation', 'Pearson r (Wind / Temp)', 'Risk Radar + Advection'],
                ['Export', 'Print-safe PDF Reports', 'CSV / JSON validation'],
              ].map(([k, a, b]) => (
                <div key={k}>
                  <dd>{a}</dd>
                  <dt>{k}</dt>
                  <dd>{b}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="as-lot" role="group" aria-label="Network coverage">
            <p>
              <span>Selected Focus: {coverageFocus === 'orbital' ? 'Orbital CH₄ Array' : 'CPCB Surface Grid'}</span>
              <b>{Math.round(coveragePct * 100)}% India corridor coverage active</b>
            </p>
            <div className="as-lot-bar">
              <i style={{ transform: `scaleX(${coveragePct})` }} />
            </div>
          </div>

          <div className="as-limited-cta">
            <p>Zero mock filler numbers — provenance badges distinguish every live Open-Meteo/Supabase read from demo fallback.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className="as-btn" onClick={() => navigate('/dashboard')}>
                Enter EVS Dashboard
              </button>
              <button type="button" className="as-btn as-btn-line" onClick={() => navigate('/login')}>
                Sign In / Guest Access
              </button>
            </div>
          </div>
        </section>

        {/* ---- Footer with Self-Drawing AirSense Mark ---- */}
        <footer className="as-foot" data-sec="footer">
          <svg className="as-foot-mark" viewBox="0 0 64 64" aria-hidden="true">
            <path className="as-foot-outline" d="M16 48A26 26 0 0 1 48 48M22 48A18 18 0 0 1 42 48M27 48A11 11 0 0 1 37 48" />
            <circle className="as-foot-arc" cx="32" cy="48" r="5" fill="#D7291F" />
            <path className="as-foot-arc" d="M10 48A34 34 0 0 1 54 48" fill="none" stroke="#E9A63C" strokeWidth="1.5" opacity="0.7" />
          </svg>
          <p className="as-foot-line">From stratospheric plumes to city airsheds — rendered honestly.</p>

          <form className="as-news" onSubmit={handleSubscribe} noValidate>
            <label htmlFor={`${uid}mail`}>Subscribe to Basin Anomaly Dispatches</label>
            <div>
              <input
                id={`${uid}mail`}
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (mailState !== 'idle') setMailState('idle');
                }}
                placeholder="analyst@institution.org"
                aria-invalid={mailState === 'bad'}
              />
              <button type="submit" className="as-btn">
                Notify
              </button>
            </div>
            <p className="as-news-msg" aria-live="polite">
              {mailState === 'bad'
                ? 'Please enter a valid email address.'
                : mailState === 'ok'
                  ? 'Registered for weekly basin briefing digests.'
                  : ''}
            </p>
          </form>

          <div className="as-foot-cols">
            <div>
              <h3>Observatory</h3>
              <ul>
                <li><button type="button" onClick={() => navigate('/dashboard')}>CH₄ Dashboard</button></li>
                <li><button type="button" onClick={() => navigate('/map')}>Spatial Map</button></li>
                <li><button type="button" onClick={() => navigate('/aqi')}>Air Quality</button></li>
                <li><button type="button" onClick={() => navigate('/weather')}>Weather &amp; Wind</button></li>
              </ul>
            </div>
            <div>
              <h3>Analysis</h3>
              <ul>
                <li><button type="button" onClick={() => navigate('/predictions')}>Risk Forecasts</button></li>
                <li><button type="button" onClick={() => navigate('/source-analysis')}>Source Attribution</button></li>
                <li><button type="button" onClick={() => navigate('/alerts')}>Alert Matrix</button></li>
              </ul>
            </div>
            <div>
              <h3>Operations</h3>
              <ul>
                <li><button type="button" onClick={() => navigate('/data-upload')}>CSV Upload</button></li>
                <li><button type="button" onClick={() => navigate('/reports')}>Print Reports</button></li>
                <li><button type="button" onClick={() => navigate('/settings')}>Preferences</button></li>
              </ul>
            </div>
            <div>
              <h3>Access</h3>
              <ul>
                <li><button type="button" onClick={() => navigate('/login')}>Sign In</button></li>
                <li><button type="button" onClick={() => navigate('/signup')}>Create Account</button></li>
                <li><button type="button" onClick={() => navigate('/experience')}>3D Stage View</button></li>
              </ul>
            </div>
          </div>

          <div className="as-foot-base">
            <span className="as-foot-word">AIRSENSE · INDIA</span>
            <span>Environmental Studies Telemetry Platform · Dark Obsidian System</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

const LANDING_CSS = `
.as-root{--as-tan:color-mix(in srgb,var(--as-cream) 62%,#c9784a);--as-salmon:color-mix(in srgb,var(--as-accent) 52%,#f4a289);position:relative;isolation:isolate;font-family:var(--as-sans);color:var(--as-cream);background:var(--as-ink);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-x:clip}
:where(.as-root) h1,:where(.as-root) h2,:where(.as-root) h3,:where(.as-root) p,:where(.as-root) dl,:where(.as-root) dd,:where(.as-root) ul,:where(.as-root) ol{margin:0;padding:0}
:where(.as-root) ul,:where(.as-root) ol{list-style:none}
:where(.as-root) a{color:inherit;text-decoration:none}
:where(.as-root) button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
.as-page{position:relative;container-type:inline-size}
.as-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.as-eyebrow{font-size:12px;font-family:var(--as-mono);font-weight:600;letter-spacing:.18em;text-transform:uppercase}

.as-head{position:sticky;top:0;z-index:var(--z-sticky-header);height:64px;margin-bottom:-64px;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 clamp(16px,3cqi,40px);color:var(--as-cream);background:color-mix(in srgb,#0A0808 58%,transparent);-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2);transition:background .5s,color .5s;border-bottom:1px solid rgba(245,236,225,.08)}
.as-head.is-solid{background:color-mix(in srgb,var(--as-ink) 90%,transparent);border-bottom-color:rgba(245,236,225,.12)}
.as-logo{display:inline-flex;align-items:center;gap:10px;font-family:var(--as-display);font-weight:800;font-size:15px;letter-spacing:.2em}
.as-logo-mark{color:var(--as-accent);transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.as-logo:hover .as-logo-mark{transform:rotate(-8deg) scale(1.06)}
.as-nav{display:flex;gap:28px;font-size:13px;font-weight:600;letter-spacing:.06em}
.as-nav a{position:relative;padding:8px 0;opacity:.72;transition:opacity .2s}
.as-nav a:hover,.as-nav a[aria-current]{opacity:1}
.as-nav a::after{content:"";position:absolute;left:0;right:0;bottom:2px;height:2px;background:var(--as-accent);transform:scaleX(0);transform-origin:left;transition:transform .35s cubic-bezier(.2,.7,.2,1)}
.as-nav a:hover::after,.as-nav a[aria-current]::after{transform:scaleX(1)}
.as-head-end{display:flex;align-items:center;gap:10px}
.as-ghost-link{font-size:13px;font-weight:600;opacity:.78;padding:8px 12px;border-radius:99px;border:1px solid rgba(245,236,225,.16);transition:opacity .2s,border-color .2s}
.as-ghost-link:hover{opacity:1;border-color:var(--as-cream)}
.as-pill{display:inline-flex;align-items:center;gap:10px;height:38px;padding:0 6px 0 16px;border-radius:99px;background:var(--as-accent);color:#FFF8EF;font-size:13px;font-weight:700;letter-spacing:.05em;transition:transform .25s}
.as-pill:hover{transform:translateY(-1px)}
.as-pill b{display:grid;place-items:center;min-width:26px;height:26px;padding:0 6px;border-radius:99px;background:#FFF8EF;color:var(--as-accent);font-family:var(--as-mono);font-size:11px;font-variant-numeric:tabular-nums}
.as-burger{display:none;flex-direction:column;justify-content:center;gap:6px;width:40px;height:40px;padding:0 10px}
.as-burger i{display:block;height:2px;background:currentColor;border-radius:2px;transition:transform .3s}
.as-burger[aria-expanded="true"] i:first-child{transform:translateY(4px) rotate(45deg)}
.as-burger[aria-expanded="true"] i:last-child{transform:translateY(-4px) rotate(-45deg)}
.as-menu{position:absolute;top:64px;right:12px;display:flex;flex-direction:column;min-width:210px;padding:8px;border-radius:16px;background:var(--as-ink);color:var(--as-cream);border:1px solid rgba(245,236,225,.15);box-shadow:0 20px 50px rgba(0,0,0,.55)}
.as-menu[hidden]{display:none}
.as-menu a,.as-menu button{padding:11px 14px;border-radius:10px;font-weight:600;text-align:left}
.as-menu a:hover,.as-menu button:hover{background:rgba(245,236,225,.08)}

.as-hero{position:relative;height:calc(var(--h) * 3.5);background:var(--as-skyBottom)}
.as-hero-stage{position:sticky;top:0;height:var(--h);min-height:540px;overflow:hidden}
.as-sky{position:absolute;inset:0;background:linear-gradient(180deg,var(--as-skyTop) 0%,var(--as-skyBottom) 78%)}
.as-stars,.as-far,.as-peak,.as-field-art{position:absolute;left:0;bottom:0;width:100%;height:100%;max-width:none}
.as-peak{transform-origin:50% 62%}
.as-sun{position:absolute;right:15%;top:11%;width:min(14cqi,148px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#F5ECE1 0 30%,rgba(233,166,60,.36) 44%,rgba(215,41,31,0) 72%)}
.as-smoke{animation:as-smoke 7s ease-in-out infinite alternate}
@keyframes as-smoke{from{transform:translate(0,0);opacity:.82}to{transform:translate(16px,-12px);opacity:1}}
.as-cloud{position:absolute;left:0;right:0;pointer-events:none;transition:opacity 1s}
.as-cloud i{position:absolute;top:0;left:0;bottom:0;width:200%;background-repeat:repeat-x;background-size:50% 100%;animation:as-drift 120s linear infinite;filter:brightness(.55) saturate(.7)}
.as-cloud-back{bottom:30%;height:34%}
.as-cloud-mid{bottom:2%;height:44%}
.as-cloud-mid i{animation-duration:90s;animation-direction:reverse}
.as-cloud-front{bottom:-16%;height:60%;transform-origin:50% 100%}
.as-cloud-front i{animation-duration:70s}
@keyframes as-drift{to{transform:translateX(-50%)}}
.as-hero-title{position:absolute;left:0;right:0;top:25%;z-index:1;text-align:center;color:var(--as-cream);font-family:var(--as-display);font-weight:800;font-size:clamp(54px,10.6cqi,168px);line-height:.88;letter-spacing:-.04em;text-shadow:0 8px 44px rgba(0,0,0,.45)}
.as-line{display:block;overflow:hidden;padding:0 .04em .08em}
.as-hero-char,.as-crop-char{display:inline-block;will-change:transform}
.as-field{position:absolute;inset:0;opacity:0;transform-origin:50% 100%}
.as-field::after{content:"";position:absolute;left:0;right:0;bottom:0;height:52%;background:linear-gradient(0deg,rgba(14,13,13,.84),rgba(14,13,13,0))}
.as-veil{position:absolute;inset:0;opacity:0;pointer-events:none;background:radial-gradient(ellipse at 50% 52%,#544038 0 38%,#241B17 100%)}
.as-alt-cap{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 16px;text-align:center;color:var(--as-cream);opacity:0;pointer-events:none}
.as-alt-label{font-family:var(--as-mono);font-size:12px;font-weight:600;letter-spacing:.28em;text-transform:uppercase;opacity:.68}
.as-alt-big{font-family:var(--as-mono);font-weight:200;font-size:clamp(74px,15cqi,228px);line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums;margin:6px 0 10px}
.as-alt-big small{font-size:.3em;font-weight:500;letter-spacing:0;margin-left:.12em}
.as-alt-soil{font-size:clamp(16px,1.7cqi,22px);font-weight:700;letter-spacing:-.01em;color:var(--as-accent)}
.as-field-cap{position:absolute;left:clamp(16px,5cqi,80px);bottom:clamp(28px,6cqi,72px);max-width:480px;color:var(--as-cream);opacity:0;z-index:2;text-shadow:0 1px 24px rgba(0,0,0,.4)}
.as-field-cap p:nth-child(2){margin-top:12px;font-size:clamp(15px,1.45cqi,18px);line-height:1.55;color:color-mix(in srgb,var(--as-cream) 86%,transparent)}
.as-hero-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
.as-hud{position:absolute;right:clamp(16px,3cqi,44px);top:50%;transform:translateY(-50%);display:flex;align-items:center;gap:16px;color:var(--as-cream);pointer-events:none;z-index:2}
.as-hud-scale{display:flex;flex-direction:column;align-items:center;gap:8px;font-family:var(--as-mono);font-size:10px;font-weight:600;letter-spacing:.12em;font-variant-numeric:tabular-nums}
.as-hud-rail{position:relative;width:12px;height:min(26vh,220px);background:repeating-linear-gradient(180deg,currentColor 0 1px,transparent 1px 11px);opacity:.88}
.as-hud-mark{position:absolute;left:-7px;right:-7px;top:0;height:100%}
.as-hud-mark::before{content:"";position:absolute;left:0;right:0;top:-1px;height:3px;background:var(--as-accent)}
.as-hud-read{display:flex;flex-direction:column;font-size:12px;font-weight:600;letter-spacing:.06em}
.as-hud-read b{font-family:var(--as-mono);font-size:30px;font-weight:300;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.as-hud-read small{font-family:var(--as-mono);font-size:10px;letter-spacing:.14em;text-transform:uppercase;opacity:.72;margin-top:4px}
.as-hero-cue{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:10px;color:var(--as-cream);font-family:var(--as-mono);font-size:11px;font-weight:600;letter-spacing:.2em;text-transform:uppercase}
.as-hero-cue span{animation:as-in 1s .8s both}
@keyframes as-in{from{opacity:0;transform:translateY(8px)}}
.as-hero-cue i{width:1px;height:44px;background:linear-gradient(currentColor,currentColor) 0 0/1px 40% no-repeat;animation:as-cue 1.8s cubic-bezier(.6,0,.3,1) infinite;opacity:.9}
@keyframes as-cue{from{background-position:0 -20px}to{background-position:0 60px}}
.as-grain{position:absolute;inset:0;pointer-events:none;background-image:var(--as-grain);opacity:.65}

.as-crop{position:relative;overflow:hidden;background:var(--as-crop);padding:clamp(110px,13cqi,190px) clamp(16px,4cqi,64px) clamp(90px,10cqi,140px);text-align:center}
.as-crop-stage{position:relative;display:grid;place-items:center;max-width:1100px;margin:0 auto}
.as-disc{position:absolute;left:50%;top:66%;width:min(34cqi,400px);aspect-ratio:1;margin:calc(min(34cqi,400px) / -2) 0 0 calc(min(34cqi,400px) / -2);border-radius:50%;background:var(--as-disc)}
.as-crop-title{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;font-family:var(--as-display);font-weight:800;font-size:clamp(66px,13.5cqi,210px);line-height:.84;letter-spacing:-.045em;color:#F5ECE1}
.as-cluster-wrap{position:absolute;z-index:2;left:50%;top:58%;width:min(40cqi,500px);margin-left:calc(min(40cqi,500px) / -2);pointer-events:none}
.as-cluster-lean{display:block}
.as-cluster{display:block;width:100%;height:auto;max-width:none;filter:drop-shadow(0 26px 30px rgba(0,0,0,.4))}
.as-crop-body{position:relative;max-width:540px;margin:clamp(160px,20cqi,270px) auto 0;font-size:16px;line-height:1.7;color:color-mix(in srgb,#F5ECE1 84%,transparent)}
.as-crop-stats{position:relative;display:grid;grid-template-columns:repeat(3,1fr);max-width:820px;margin:48px auto 0;border-top:1px solid rgba(245,236,225,.2)}
.as-crop-stats div{padding:20px 12px 0}
.as-crop-stats div+div{border-left:1px solid rgba(245,236,225,.2)}
.as-crop-stats dt{font-family:var(--as-mono);font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;opacity:.7}
.as-crop-stats dd{margin-top:8px;font-family:var(--as-mono);font-size:clamp(18px,1.9cqi,26px);font-weight:700;color:#F5ECE1}

.as-origins{position:relative;height:calc(var(--h) * (var(--steps) + 1.8));background:var(--as-ink)}
.as-map-stage{position:sticky;top:0;height:var(--h);min-height:580px;overflow:hidden}
.as-map-svg{position:absolute;inset:0;width:100%;height:100%;max-width:none}
.as-map-land{fill:color-mix(in srgb,var(--as-cream) 10%,var(--as-ink));stroke:color-mix(in srgb,var(--as-cream) 16%,var(--as-ink));stroke-width:.6;vector-effect:non-scaling-stroke;stroke-linejoin:round}
.as-map-india{fill:color-mix(in srgb,var(--as-cream) 16%,var(--as-ink));stroke:color-mix(in srgb,var(--as-cream) 34%,var(--as-ink));stroke-width:1.1;vector-effect:non-scaling-stroke}
.as-map-ghost{fill:var(--as-accent);opacity:.26;transition:opacity .5s}
.as-map-ghost.is-on{opacity:0}
.as-map-morph{fill:var(--as-accent);stroke:#FFF8EF;stroke-width:1;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.as-map-pin{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;transition:opacity .5s}
.as-map-pin i{position:absolute;left:-60px;top:-60px;width:120px;height:120px;border-radius:50%;border:1.5px solid var(--as-accent);animation:as-ping 2.8s cubic-bezier(.2,.6,.3,1) infinite}
.as-map-pin i+i{animation-delay:1.4s}
@keyframes as-ping{from{transform:scale(.15);opacity:1}to{transform:scale(1.4);opacity:0}}
.as-map-shade{position:absolute;inset:0;pointer-events:none;background:linear-gradient(0deg,var(--as-ink) 0%,color-mix(in srgb,var(--as-ink) 62%,transparent) 24%,transparent 48%),linear-gradient(180deg,var(--as-ink) 0%,transparent 16%)}
.as-map-intro{position:absolute;left:16px;right:16px;top:50%;text-align:center;opacity:0;transform:translateY(-44%);transition:opacity .6s,transform .8s cubic-bezier(.2,.8,.2,1);pointer-events:none}
.as-map-intro.is-on{opacity:1;transform:translateY(-50%)}
.as-map-kicker{display:inline-flex;align-items:center;gap:8px;font-family:var(--as-mono);font-size:12px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:var(--as-cream)}
.as-map-intro h2{margin:18px 0 20px;font-family:var(--as-display);font-size:clamp(44px,7.2cqi,112px);font-weight:800;line-height:.92;letter-spacing:-.045em;color:var(--as-accent)}
.as-map-intro p:last-child{max-width:440px;margin:0 auto;font-size:15px;line-height:1.65;color:color-mix(in srgb,var(--as-cream) 72%,transparent)}
.as-map-cap{position:absolute;left:16px;right:16px;bottom:clamp(36px,7vh,80px);text-align:center;visibility:hidden;transition:visibility 0s .6s}
.as-map-cap.is-on{visibility:visible;transition:none}
.as-map-cap>*{opacity:0;transform:translateY(24px);transition:opacity .45s,transform .7s cubic-bezier(.2,.8,.2,1)}
.as-map-cap.is-on>*{opacity:1;transform:none}
.as-map-year{font-family:var(--as-mono);font-size:13px;font-weight:700;letter-spacing:.28em;color:color-mix(in srgb,var(--as-cream) 72%,transparent)}
.as-map-cap h3{margin:8px 0 12px;font-family:var(--as-display);font-size:clamp(40px,6.4cqi,98px);font-weight:800;line-height:.92;letter-spacing:-.04em;color:#F5ECE1}
.as-map-meta{font-family:var(--as-mono);font-size:13px;font-weight:600;color:color-mix(in srgb,var(--as-cream) 82%,transparent)}
.as-map-blurb{max-width:48ch;margin:10px auto 0;font-size:14px;line-height:1.6;color:color-mix(in srgb,var(--as-cream) 64%,transparent)}
.as-map-cap ul{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:16px}
.as-map-cap li{padding:6px 13px;border-radius:99px;border:1px solid color-mix(in srgb,var(--as-accent) 72%,transparent);font-family:var(--as-mono);font-size:11.5px;font-weight:600;color:var(--as-cream)}
.as-map-years{position:absolute;right:clamp(16px,4cqi,64px);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:4px;z-index:3}
.as-map-years button{position:relative;display:flex;flex-direction:column;align-items:flex-end;padding:10px 18px 10px 0;opacity:.45;transition:opacity .3s,color .3s}
.as-map-years button::after{content:"";position:absolute;right:0;top:12px;bottom:12px;width:2px;background:currentColor;transform:scaleY(.3);transition:transform .4s}
.as-map-years button:hover{opacity:.85}
.as-map-years button.is-on{opacity:1;color:var(--as-accent)}
.as-map-years button.is-on::after{transform:scaleY(1)}
.as-map-years span{font-family:var(--as-mono);font-size:16px;font-weight:800}
.as-map-years small{font-family:var(--as-mono);font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--as-cream);opacity:.78}

.as-bean{position:relative;overflow:hidden;background:var(--as-brown);padding:clamp(80px,9cqi,140px) clamp(16px,4cqi,64px) clamp(40px,5cqi,80px)}
.as-packs{display:flex;justify-content:center;flex-wrap:wrap;gap:clamp(14px,1.8cqi,24px)}
.as-pack{width:min(270px,40cqi);perspective:1000px;--gx:50%;cursor:pointer}
.as-pack-tilt{position:relative;display:grid;place-items:center;aspect-ratio:5/6;border-radius:14px;overflow:hidden;transform-style:preserve-3d;background:radial-gradient(110% 80% at var(--gx) 0%,rgba(255,255,255,.18),rgba(255,255,255,0) 60%),#9E3A2A;box-shadow:0 24px 50px rgba(0,0,0,.32)}
.as-pack:nth-child(2) .as-pack-tilt{background:radial-gradient(110% 80% at var(--gx) 0%,rgba(255,255,255,.18),rgba(255,255,255,0) 60%),#8D582C}
.as-pack-tag{position:absolute;right:12px;top:12px;padding:4px 9px;border-radius:99px;background:rgba(0,0,0,.32);color:#F5ECE1;font-family:var(--as-mono);font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}
.as-pack-art{display:block;width:62%;height:auto;max-width:none;transform:translateZ(40px);filter:drop-shadow(0 20px 20px rgba(0,0,0,.32))}
.as-pack-word{font-family:var(--as-display);font-weight:800;letter-spacing:.12em}
.as-pack-sm{font-family:var(--as-mono);font-size:12px;font-weight:700;letter-spacing:.18em}
.as-pack-xs{font-family:var(--as-mono);font-size:10px;font-weight:500;letter-spacing:.22em;opacity:.85}
.as-stick-word{font-family:var(--as-display);font-size:15px;font-weight:800;letter-spacing:.28em}
.as-pack-cap{display:flex;flex-direction:column;align-items:center;gap:2px;margin-top:12px;text-align:center;font-size:13px}
.as-pack-cap span{opacity:.66;font-size:12px}
.as-pack-note{max-width:460px;margin:30px auto 0;text-align:center;font-size:13px;line-height:1.7;color:color-mix(in srgb,var(--as-cream) 68%,transparent)}
.as-show{margin-top:clamp(100px,13cqi,190px);text-align:center}
.as-stick .as-show{margin-top:0}
.as-show-kicker{font-family:var(--as-mono);font-size:12px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:var(--as-tan)}
.as-show-pill{display:inline-block;padding:8px 18px;border-radius:99px;border:1px solid color-mix(in srgb,var(--as-salmon) 70%,transparent);font-family:var(--as-mono);font-size:11.5px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--as-salmon)}
.as-display{margin-top:18px;display:flex;flex-direction:column;align-items:center;font-family:var(--as-display);font-weight:300;font-size:clamp(68px,13.5cqi,206px);line-height:.94;text-transform:uppercase;color:var(--as-tan)}
.as-display-red{color:var(--as-salmon)}
.as-display-char{display:inline-block}
.as-show-sub{max-width:440px;margin:26px auto 0;font-size:14px;line-height:1.7;color:color-mix(in srgb,var(--as-cream) 66%,transparent)}
.as-bean-lead{margin-top:clamp(110px,14cqi,200px);text-align:center}
.as-iris-spin{width:38px;height:38px;margin:0 auto 18px;color:#E9A63C}
.as-bean-year{font-family:var(--as-mono);font-size:clamp(22px,2.4cqi,30px);font-weight:800;color:var(--as-tan)}
.as-lead{font-family:var(--as-display);font-size:clamp(22px,2.6cqi,34px);font-weight:800;line-height:1.18;letter-spacing:-.02em;max-width:18ch;margin:6px auto 0;color:var(--as-tan)}

.as-float{position:relative;max-width:1240px;margin:clamp(70px,9cqi,140px) auto 0;padding:6vh 0 calc(10vh + 90px)}
.as-float-cap{position:absolute;inset:0;left:28%;right:28%;pointer-events:none}
.as-float-sticky{position:sticky;top:calc(50% - 90px);display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:180px;text-align:center}
.as-float-label{font-family:var(--as-mono);font-size:11px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:var(--as-salmon)}
.as-float-name{margin-top:10px;font-family:var(--as-display);font-weight:300;font-size:clamp(34px,4.4cqi,64px);line-height:1;color:var(--as-tan)}
.as-float-body{max-width:30ch;margin:14px auto 0;font-size:14px;line-height:1.6;color:color-mix(in srgb,var(--as-cream) 74%,transparent)}
.as-float-slot{position:relative;width:clamp(150px,19cqi,250px);margin-bottom:clamp(-90px,-6cqi,-40px)}
.as-float-slot.is-r{margin-left:auto;margin-right:4%}
.as-float-slot.is-l{margin-left:4%}
.as-fcard{position:relative;display:flex;flex-direction:column;justify-content:space-between;width:100%;aspect-ratio:4/5;padding:14px;border-radius:12px;overflow:hidden;text-align:left;background:var(--c);color:var(--ink);box-shadow:0 30px 60px rgba(0,0,0,.32);transition:box-shadow .4s,outline-color .3s;outline:2px solid transparent;outline-offset:4px}
.as-fcard:hover{box-shadow:0 40px 80px rgba(0,0,0,.44)}
.as-fcard.is-on{outline-color:color-mix(in srgb,var(--as-tan) 75%,transparent)}
.as-fcard-pat{position:absolute;inset:0;width:100%;height:100%;max-width:none;pointer-events:none;transition:transform 1.2s cubic-bezier(.2,.8,.2,1)}
.as-fcard:hover .as-fcard-pat{transform:scale(1.12) rotate(2deg)}
.as-fcard-label,.as-fcard-name,.as-fcard-body{position:relative}
.as-fcard-label{font-family:var(--as-mono);font-size:10px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;opacity:.85}
.as-fcard-name{margin-top:auto;font-family:var(--as-display);font-size:clamp(15px,1.5cqi,20px);font-weight:800;line-height:1.1}
.as-fcard-body{max-height:0;overflow:hidden;opacity:0;font-size:12px;line-height:1.45;transition:max-height .5s,opacity .4s,margin .5s}

.as-strip{position:relative;height:calc(var(--h) * 2.8);background:var(--as-brown)}
.as-strip-stage{position:sticky;top:0;height:var(--h);min-height:600px;overflow:hidden;display:flex;flex-direction:column;justify-content:center;gap:clamp(28px,4cqi,48px)}
.as-strip-head{position:relative;display:flex;align-items:flex-end;justify-content:space-between;gap:24px 48px;flex-wrap:wrap;padding:0 clamp(16px,4cqi,64px)}
.as-strip-head h2{max-width:14ch;font-family:var(--as-display);font-size:clamp(26px,3cqi,44px);font-weight:800;line-height:1.08;letter-spacing:-.025em;color:var(--as-tan)}
.as-strip-head p{max-width:320px;font-size:13.5px;line-height:1.6;color:color-mix(in srgb,var(--as-cream) 66%,transparent)}
.as-strip-bar{position:absolute;left:clamp(16px,4cqi,64px);bottom:-18px;width:min(260px,40cqi);height:2px;background:color-mix(in srgb,var(--as-cream) 16%,transparent)}
.as-strip-bar i{position:absolute;inset:0;background:var(--as-accent);transform-origin:left}
.as-strip-track{display:flex;gap:clamp(12px,1.6cqi,20px);width:max-content;padding:0 clamp(16px,4cqi,64px)}
.as-step{flex:none;width:clamp(210px,21cqi,290px)}
.as-step-pic{position:relative;display:grid;place-items:center;aspect-ratio:4/5;border-radius:12px;overflow:hidden;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
.as-step:hover .as-step-pic{transform:translateY(-6px)}
.as-step[data-tone="0"] .as-step-pic{background:linear-gradient(160deg,#5C7E34,#273F1D);color:#F5ECE1}
.as-step[data-tone="1"] .as-step-pic{background:linear-gradient(160deg,#B84132,#5C1A12);color:#F5ECE1}
.as-step[data-tone="2"] .as-step-pic{background:linear-gradient(160deg,#C9984E,#725027);color:#FFF7EA}
.as-step[data-tone="3"] .as-step-pic{background:linear-gradient(160deg,#4E3328,#221612);color:#F5ECE1}
.as-step-icon{width:54%;height:auto;max-width:none;transition:transform .8s cubic-bezier(.2,.8,.2,1)}
.as-step:hover .as-step-icon{transform:scale(1.08) rotate(-6deg)}
.as-step-n{position:absolute;left:14px;top:12px;font-family:var(--as-mono);font-size:12px;font-weight:700;letter-spacing:.16em;opacity:.85}
.as-step h3{margin-top:14px;font-family:var(--as-display);font-size:16px;font-weight:800}
.as-step p{margin-top:6px;font-size:13px;line-height:1.55;color:color-mix(in srgb,var(--as-cream) 68%,transparent)}
.as-step b{display:block;margin-top:10px;font-family:var(--as-mono);font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--as-tan)}

.as-stick{position:relative;overflow:hidden;background:var(--as-deep);padding:clamp(100px,11cqi,170px) clamp(16px,4cqi,64px)}
.as-brew-head{margin-top:clamp(56px,7cqi,100px);text-align:center}
.as-tag{display:inline-block;padding:5px 12px;border-radius:4px;background:var(--as-accent);color:#FFF8EF;font-family:var(--as-mono);font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}
.as-brew-head h3{max-width:18ch;margin:16px auto 0;font-family:var(--as-display);font-size:clamp(24px,2.8cqi,38px);font-weight:800;line-height:1.15;color:var(--as-salmon)}
.as-brew{display:grid;grid-template-columns:1fr 1.15fr;align-items:center;gap:clamp(28px,5cqi,80px);max-width:1180px;margin:clamp(50px,6.5cqi,96px) auto 0}
.as-fan{position:relative;height:clamp(360px,38cqi,480px)}
.as-fan-disc{position:absolute;left:50%;bottom:4%;width:84%;aspect-ratio:1;border-radius:50%;transform:translateX(-50%);background:radial-gradient(circle at 50% 46%,color-mix(in srgb,var(--blend) 48%,transparent),transparent 64%);transition:background .7s}
.as-fan-stick{position:absolute;left:50%;bottom:8%;width:clamp(52px,5cqi,72px);margin-left:calc(clamp(52px,5cqi,72px) / -2);transform-origin:50% 100%;transform:translateX(calc(var(--off) * 145%)) rotate(calc(var(--off) * 14deg)) scale(.92);filter:brightness(.74) saturate(.84);cursor:pointer;transition:transform .8s cubic-bezier(.2,.8,.2,1),filter .5s}
.as-fan-stick:hover{filter:brightness(.95)}
.as-fan-stick.is-on{transform:translateX(calc(var(--off) * 145%)) rotate(calc(var(--off) * 14deg)) translateY(-14%) scale(1.04);filter:none}
.as-fan-card{display:block;width:100%;height:auto;max-width:none;filter:drop-shadow(0 18px 18px rgba(0,0,0,.38))}
.as-blends{display:flex;flex-wrap:wrap;gap:8px}
.as-blends button{display:inline-flex;align-items:center;gap:9px;height:42px;padding:0 18px;border-radius:99px;border:1px solid color-mix(in srgb,var(--as-cream) 26%,transparent);font-size:13px;font-weight:600;transition:background .3s,color .3s,border-color .3s}
.as-blends button:hover{border-color:var(--as-cream)}
.as-blends button i{width:10px;height:10px;border-radius:50%;background:var(--c)}
.as-blends button.is-on{background:var(--as-cream);border-color:var(--as-cream);color:var(--as-deep)}
.as-cup-row{display:grid;grid-template-columns:minmax(170px,240px) 1fr;align-items:center;gap:clamp(18px,3cqi,40px);margin-top:30px}
.as-cup{display:block;width:100%;height:auto;max-width:none;overflow:visible}
.as-blend-info h3{font-family:var(--as-display);font-size:30px;font-weight:800;letter-spacing:-.025em}
.as-blend-info p{margin-top:6px;font-size:15px;line-height:1.55;color:color-mix(in srgb,var(--as-cream) 78%,transparent)}
.as-strength{display:flex;align-items:center;gap:5px;margin-top:16px}
.as-strength span{margin-right:8px;font-family:var(--as-mono);font-size:11px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;opacity:.62}
.as-strength i{width:24px;height:6px;border-radius:3px;background:color-mix(in srgb,var(--as-cream) 16%,transparent);transition:background .4s}
.as-strength i.is-on{background:var(--blend)}
.as-brew-how{margin:14px 0 22px;font-family:var(--as-mono);font-size:12px;letter-spacing:.06em;opacity:.8}
.as-btn{display:inline-flex;align-items:center;justify-content:center;height:48px;padding:0 24px;border-radius:99px;background:var(--as-accent);color:#FFF8EF;font-size:13.5px;font-weight:700;letter-spacing:.03em;transition:transform .25s cubic-bezier(.2,.8,.2,1),background .3s,opacity .3s}
.as-btn:hover{transform:translateY(-2px)}
.as-btn:disabled{opacity:.6;cursor:default;transform:none}
.as-btn-line{background:transparent;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--as-cream) 40%,transparent);color:var(--as-cream)}
.as-btn-line:hover,.as-btn-line.is-done{background:var(--as-accent);box-shadow:none;color:#FFF8EF}

.as-limited{position:relative;background:var(--as-brown);padding:clamp(100px,11cqi,160px) clamp(16px,4cqi,64px)}
.as-limited-head{text-align:center}
.as-tag-line{background:transparent;color:var(--as-tan);border:1px solid color-mix(in srgb,var(--as-tan) 60%,transparent);border-radius:99px;padding:7px 16px}
.as-limited-head h2{display:flex;flex-direction:column;margin:22px auto 0;font-family:var(--as-display);font-size:clamp(30px,4.4cqi,62px);font-weight:800;line-height:1.08;letter-spacing:-.03em;color:#F5ECE1}
.as-limited-head h2 span:first-child{color:var(--as-tan)}
.as-limited-head p{max-width:440px;margin:18px auto 0;font-size:14px;line-height:1.7;color:color-mix(in srgb,var(--as-cream) 66%,transparent)}
.as-compare{display:grid;grid-template-columns:1fr 1fr;column-gap:clamp(20px,6cqi,120px);max-width:880px;margin:clamp(56px,7cqi,90px) auto 0}
.as-cmp-prod{display:flex;flex-direction:column;align-items:center;text-align:center}
.as-cmp-art{position:relative;display:grid;place-items:center;width:min(220px,100%);aspect-ratio:5/6}
.as-cmp-art .as-pack-art{width:76%;transform:none;transition:transform .7s cubic-bezier(.2,.8,.2,1)}
.as-cmp-prod:hover .as-cmp-art .as-pack-art{transform:translateY(-8px) rotate(-3deg)}
.as-cmp-prod h3{margin-top:10px;font-family:var(--as-display);font-size:16px;font-weight:700}
.as-price{display:block;margin-top:4px;font-family:var(--as-mono);font-size:22px;font-weight:800;color:var(--as-tan)}
.as-cmp-table{grid-column:1 / -1;margin-top:clamp(36px,5cqi,60px);border-top:1px solid color-mix(in srgb,var(--as-cream) 14%,transparent)}
.as-cmp-table div{display:grid;grid-template-columns:1fr 120px 1fr;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid color-mix(in srgb,var(--as-cream) 14%,transparent);font-size:13px}
.as-cmp-table dt{font-family:var(--as-mono);font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;text-align:center;color:color-mix(in srgb,var(--as-cream) 52%,transparent)}
.as-cmp-table dd{text-align:center;font-weight:600}
.as-lot{max-width:880px;margin:40px auto 0}
.as-lot p{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;font-family:var(--as-mono);font-size:12px}
.as-lot p span{opacity:.64}
.as-lot-bar{position:relative;height:3px;margin-top:10px;border-radius:2px;overflow:hidden;background:color-mix(in srgb,var(--as-cream) 14%,transparent)}
.as-lot-bar i{position:absolute;inset:0;background:var(--as-accent);transform-origin:left;transition:transform .7s cubic-bezier(.2,.8,.2,1)}
.as-limited-cta{margin-top:44px;text-align:center}
.as-limited-cta p{max-width:480px;margin:0 auto 18px;font-size:13px;color:color-mix(in srgb,var(--as-cream) 64%,transparent)}

.as-foot{position:relative;background:var(--as-ink);padding:clamp(96px,11cqi,150px) clamp(16px,4cqi,64px) 28px;text-align:center}
.as-foot-mark{display:block;width:clamp(110px,15cqi,180px);height:auto;max-width:none;margin:0 auto;overflow:visible}
.as-foot-outline{fill:none;stroke:var(--as-accent);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
.as-foot-line{max-width:22ch;margin:26px auto 0;font-family:var(--as-display);font-size:clamp(18px,2cqi,26px);font-weight:700;line-height:1.25;color:var(--as-accent)}
.as-news{max-width:540px;margin:44px auto 0}
.as-news label{font-size:13px;opacity:.74}
.as-news div{display:flex;gap:8px;margin-top:12px}
.as-news input{flex:1;min-width:0;height:48px;padding:0 22px;border-radius:99px;border:1px solid color-mix(in srgb,var(--as-cream) 26%,transparent);background:transparent;color:var(--as-cream);font:inherit;font-size:15px;outline:none;transition:border-color .2s}
.as-news input::placeholder{color:color-mix(in srgb,var(--as-cream) 40%,transparent)}
.as-news input:focus{border-color:var(--as-cream)}
.as-news input[aria-invalid="true"]{border-color:var(--as-accent)}
.as-news-msg{min-height:1.5em;margin-top:10px;font-size:13px;color:color-mix(in srgb,var(--as-cream) 82%,transparent)}
.as-foot-cols{display:grid;grid-template-columns:repeat(4,1fr);gap:28px;max-width:980px;margin:72px auto 0;text-align:left}
.as-foot-cols h3{margin-bottom:14px;font-family:var(--as-mono);font-size:11px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;opacity:.55}
.as-foot-cols li+li{margin-top:9px}
.as-foot-cols button{font-size:14px;opacity:.8;transition:opacity .2s,color .2s}
.as-foot-cols button:hover{opacity:1;color:var(--as-accent)}
.as-foot-base{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px 24px;max-width:1180px;margin:72px auto 0;padding-top:22px;border-top:1px solid color-mix(in srgb,var(--as-cream) 12%,transparent);font-family:var(--as-mono);font-size:12px;color:color-mix(in srgb,var(--as-cream) 66%,transparent)}
.as-foot-word{color:var(--as-accent);font-weight:800;letter-spacing:.2em}

@container (max-width: 900px){
  .as-nav,.as-ghost-link{display:none}
  .as-burger{display:inline-flex;min-width:44px;min-height:44px}
  .as-brew{grid-template-columns:1fr}
  .as-map-years{left:12px;right:12px;top:76px;transform:none;flex-direction:row;justify-content:center;gap:14px}
  .as-map-years button{align-items:center;padding:0 0 12px}
  .as-map-years button::after{left:10px;right:10px;top:auto;bottom:0;width:auto;height:2px;transform:scaleX(.3)}
  .as-map-years button.is-on::after{transform:scaleX(1)}
  .as-map-blurb{display:none}
  .as-foot-cols{grid-template-columns:repeat(2,1fr)}
  .as-float-cap{left:20%;right:20%}
}
@container (max-width: 767px){
  .as-hero{height:calc(var(--h) * 2.4)}
  .as-origins{height:calc(var(--h) * (var(--steps) + 0.9))}
  .as-strip{height:auto}
  .as-strip-stage{position:relative;height:auto;min-height:0;padding:72px 0;gap:28px}
  .as-strip-track{width:auto;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;padding:0 16px 14px;scrollbar-width:none}
  .as-strip-track::-webkit-scrollbar{display:none}
  .as-step{scroll-snap-align:start;width:72vw;max-width:270px}
  .as-strip-bar{display:none}
}
@container (max-width: 600px){
  .as-head{height:58px;margin-bottom:-58px}
  .as-logo{font-size:14px;letter-spacing:.16em}
  .as-pill{height:36px;padding:0 5px 0 13px;font-size:12px}
  .as-hero-title{top:24%;font-size:clamp(44px,13cqi,72px)}
  .as-field-cap{left:16px;right:16px;bottom:22px;max-width:none}
  .as-hero-actions{flex-direction:column;gap:8px}
  .as-hero-actions .as-btn{width:100%;height:44px}
  .as-crop{padding:84px 16px 72px}
  .as-crop-stats{grid-template-columns:1fr}
  .as-crop-stats div+div{border-left:0;border-top:1px solid rgba(245,236,225,.2);margin-top:18px}
  .as-disc{width:56cqi;margin:-28cqi 0 0 -28cqi;top:56%}
  .as-cluster-wrap{width:78cqi;margin-left:-39cqi;top:50%}
  .as-crop-body{margin-top:130px;font-size:15px}
  .as-pack{width:min(240px,45cqi)}
  .as-cup-row{grid-template-columns:1fr}
  .as-cup{max-width:200px;margin:0 auto}
  .as-hud-scale{display:none}
  .as-hud{top:72px;right:14px;transform:none;padding:6px 12px;border-radius:12px;background:rgba(14,13,13,.55);border:1px solid rgba(245,236,225,.12);backdrop-filter:blur(8px)}
  .as-hud-read b{font-size:21px}
  .as-fan{height:260px}
  .as-fan-stick{width:44px;margin-left:-22px}
  .as-blends{justify-content:center}
  .as-float-cap{display:none}
  .as-float{display:grid;grid-template-columns:1fr;gap:14px;padding:24px 0 40px;margin-top:40px}
  .as-float-slot{width:100%;margin:0}
  .as-float-slot.is-r,.as-float-slot.is-l{margin:0}
  .as-fcard{aspect-ratio:auto;min-height:132px;padding:18px}
  .as-fcard-body{max-height:none;opacity:1;margin-top:8px;font-size:13px}
  .as-compare{column-gap:14px}
  .as-cmp-table div{grid-template-columns:1fr 84px 1fr;font-size:12px}
  .as-news div{flex-direction:column}
  .as-news .as-btn{width:100%}
  .as-foot-cols li button{min-height:36px;display:inline-flex;align-items:center}
}
@media (prefers-reduced-motion: reduce){
  .as-hero{height:var(--h)}
  .as-hero-cue{display:none}
  .as-origins{height:auto}
  .as-map-stage{position:relative}
  .as-strip{height:auto}
  .as-strip-stage{position:relative;height:auto;min-height:0;padding:88px 0}
  .as-strip-track{width:auto;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:12px}
  .as-step{scroll-snap-align:start}
  .as-strip-bar{display:none}
  .as-cloud i,.as-map-pin i,.as-smoke,.as-hero-cue i{animation:none}
}
`;
