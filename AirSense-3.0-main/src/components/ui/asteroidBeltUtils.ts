import type { ReactNode } from 'react';

export type Hex = string;
export type StippleMode = 'dither' | 'halftone' | 'none';

export type BeltPlanetParams = {
  /** Lit rock, dust and stars. */
  ink: Hex;
  /** Deep space void. */
  background: Hex;
  /** Where the planet sits, as fractions of the box: [x, y] from top-left. */
  center: [number, number];
  /** Belt diameter as a fraction of the box's shorter side. */
  size: number;
  /** Crater count. 0 is a smooth ball, 2 is saturated. */
  craters: number;
  /** Depth of the crater relief in the lighting. */
  relief: number;
  /** Dark plains (maria). 0 is a uniform grey, 1 is heavily mottled. */
  maria: number;
  /** Planet spin, as a multiplier. */
  spin: number;
  /** Where the light comes from on screen, degrees: 0 right, 90 up, 135 upper-left. */
  lightAngle: number;
  /** How far the light sits in front of the scene: 0 is side-lit with a deep terminator, 1 is nearly full. */
  lightFront: number;
  /** Inner edge of the belt, in planet radii. */
  beltInner: number;
  /** Outer edge of the belt, in planet radii. */
  beltOuter: number;
  /** Vertical scatter of the belt, in planet radii. */
  thickness: number;
  /** How far the belt opens toward the viewer, degrees. */
  tilt: number;
  /** Counter-clockwise roll of the belt on screen, degrees. */
  roll: number;
  /** Number of rocks. */
  rocks: number;
  /** Multiplier on every rock's size. */
  rockSize: number;
  /** Dust grains, as a multiplier on the default count. */
  dust: number;
  /** Diffuse haze along the belt. */
  haze: number;
  /** How strongly the belt shadows the planet. */
  beltShadow: number;
  /** Global time scale. 0 freezes the orbit. */
  speed: number;
  /** Stipple treatment. "none" is a smooth monochrome render. */
  stipple: StippleMode;
  /** Dither grain or halftone pitch, in CSS pixels. */
  stippleSize: number;
  /** Tone levels in the dither. 2 is pure one-bit. */
  levels: number;
  /** Star field density. */
  stars: number;
  /** Speckle in the black, and grain in the smooth mode. */
  grain: number;
  /** Overall exposure. */
  exposure: number;
  /** Seed for the rocks and the planet surface. */
  seed: number;
};

export type AsteroidBeltPlanetProps = {
  height?: number | string;
  params?: Partial<BeltPlanetParams>;
  interactive?: boolean;
  shatter?: boolean;
  reform?: number;
  time?: number;
  renderScale?: number;
  children?: ReactNode;
  className?: string;
  'aria-label'?: string;
};

export const BELT_PLANET_DEFAULTS: BeltPlanetParams = {
  ink: '#AFAEA2',
  background: '#1B1E4A',
  center: [0.66, 0.47],
  size: 0.94,
  craters: 1,
  relief: 1,
  maria: 0.6,
  spin: 1,
  lightAngle: 140,
  lightFront: 0.22,
  beltInner: 1.22,
  beltOuter: 2.45,
  thickness: 0.13,
  tilt: 22,
  roll: 30,
  rocks: 5200,
  rockSize: 1,
  dust: 1,
  haze: 1,
  beltShadow: 0.85,
  speed: 1,
  stipple: 'dither',
  stippleSize: 1,
  levels: 4,
  stars: 1,
  grain: 1,
  exposure: 1,
  seed: 7,
};

/** "#rgb" / "#rrggbb" -> [r, g, b] in 0..1. Anything unparseable is black. */
export function hexToRgb(hex: string): [number, number, number] {
  let h = String(hex).trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, (c) => c + c);
  if (!/^[0-9a-f]{6}$/i.test(h)) return [0, 0, 0];
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Blend two hex colors in sRGB space by factor t in [0, 1]. */
export function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  const toHex = (v: number) =>
    Math.round(Math.max(0, Math.min(255, v * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(ar + (br - ar) * k)}${toHex(ag + (bg - ag) * k)}${toHex(ab + (bb - ab) * k)}`;
}

/** Frame-rate independent ease toward a target; never overshoots. */
export function approach(current: number, target: number, dt: number, rate: number): number {
  const k = 1 - Math.exp(-Math.max(dt, 0) * rate);
  return current + (target - current) * k;
}

/** Pointer inside a rect -> tilt in -1..1 on both axes, y up. */
export function pointerToParallax(
  x: number,
  y: number,
  rect: { left: number; top: number; width: number; height: number },
): [number, number] {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const w = Math.max(rect.width, 1);
  const h = Math.max(rect.height, 1);
  return [clamp(((x - rect.left) / w) * 2 - 1), clamp(1 - ((y - rect.top) / h) * 2)];
}

/** Slow drift that stands in for a pointer when idle. */
export function idleDrift(t: number): [number, number] {
  return [
    0.35 * Math.sin(t * 0.11) + 0.12 * Math.sin(t * 0.27 + 1.7),
    0.25 * Math.sin(t * 0.15 + 0.6),
  ];
}

/** Seeded PRNG (mulberry32) so a seed always builds the same belt. */
export function rng(seed: number): () => number {
  let a = Math.floor(seed * 9973 + 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Orbital rate in rad/s at radius r (planet radii): Keplerian falloff. */
export const ORBIT_K = 0.24;

export function angularVelocity(r: number, speed = 1): number {
  return speed * ORBIT_K * Math.pow(Math.max(r, 0.5), -1.5);
}

/** Radial density of the belt, 0..1: soft edges and two faint gaps. */
export function beltDensity(r: number, inner: number, outer: number): number {
  const t = (r - inner) / Math.max(outer - inner, 1e-3);
  if (t < 0 || t > 1) return 0;
  const ss = (a: number, b: number, x: number) => {
    const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  let e = ss(0, 0.12, t) * (1 - ss(0.72, 1, t));
  e *= 1 - 0.45 * Math.exp(-(((t - 0.38) / 0.035) ** 2));
  e *= 1 - 0.3 * Math.exp(-(((t - 0.63) / 0.02) ** 2));
  return e;
}

/** Truncated power law: many small rocks, a handful of big ones. */
export function rockSize(u: number, min = 0.006, max = 0.13, slope = 1.55): number {
  const k = 1 - Math.pow(max / min, -slope);
  return min * Math.pow(1 - u * k, -1 / slope);
}

/** Camera distance so the belt's diameter spans `size` of the shorter side. */
export function cameraDistance(
  width: number,
  height: number,
  size: number,
  outer: number,
  fovDeg: number,
): number {
  const w = Math.max(width, 1);
  const h = Math.max(height, 1);
  const tan = Math.tan((fovDeg * Math.PI) / 360);
  return (outer * h) / (tan * Math.max(size, 0.05) * Math.min(w, h));
}

/** Where the planet lands: portrait boxes pull it to the middle. */
export function frameCenter(
  center: [number, number],
  width: number,
  height: number,
  size: number,
): [number, number] {
  const w = Math.max(width, 1);
  const h = Math.max(height, 1);
  const aspect = w / h;
  const pull = Math.max(0, Math.min(1, (aspect - 0.75) / 0.6));
  let x = 0.5 + (center[0] - 0.5) * pull;
  const half = (size * Math.min(w, h) * 0.5) / w;
  if (half < 0.5) x = Math.max(half, Math.min(1 - half, x));
  else x = 0.5;
  return [x, center[1]];
}

export const FLING_MAX = 60;
export const TILT_SWING = 16;

export function dragStep(
  dx: number,
  dy: number,
  fling: number,
  tiltOffset: number,
): [number, number] {
  const f = Number.isFinite(dx) ? fling + dx * 0.35 : fling;
  const t = Number.isFinite(dy) ? tiltOffset + dy * 0.09 : tiltOffset;
  return [
    Math.max(-FLING_MAX, Math.min(FLING_MAX, f)),
    Math.max(-TILT_SWING, Math.min(TILT_SWING, t)),
  ];
}

export const STIPPLES: StippleMode[] = ['dither', 'halftone', 'none'];

/** Keep every numeric parameter in a range the shaders are tuned for. */
export function sanitize(p: BeltPlanetParams): BeltPlanetParams {
  const c = (v: number, lo: number, hi: number, d: number) =>
    Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
  const D = BELT_PLANET_DEFAULTS;
  const inner = c(p.beltInner, 1.05, 4, D.beltInner);
  return {
    ...p,
    center: [
      c(p.center?.[0], -0.5, 1.5, D.center[0]),
      c(p.center?.[1], -0.5, 1.5, D.center[1]),
    ],
    size: c(p.size, 0.2, 2, D.size),
    craters: c(p.craters, 0, 2, D.craters),
    relief: c(p.relief, 0, 3, D.relief),
    maria: c(p.maria, 0, 1, D.maria),
    spin: c(p.spin, -10, 10, D.spin),
    lightAngle: c(p.lightAngle, -360, 360, D.lightAngle),
    lightFront: c(p.lightFront, 0, 2, D.lightFront),
    beltInner: inner,
    beltOuter: c(p.beltOuter, inner + 0.2, 6, Math.max(D.beltOuter, inner + 0.2)),
    thickness: c(p.thickness, 0, 0.6, D.thickness),
    tilt: c(p.tilt, 2, 80, D.tilt),
    roll: c(p.roll, -180, 180, D.roll),
    rocks: Math.round(c(p.rocks, 0, 20000, D.rocks)),
    rockSize: c(p.rockSize, 0.2, 3, D.rockSize),
    dust: c(p.dust, 0, 3, D.dust),
    haze: c(p.haze, 0, 3, D.haze),
    beltShadow: c(p.beltShadow, 0, 1, D.beltShadow),
    speed: c(p.speed, 0, 20, D.speed),
    stipple: STIPPLES.includes(p.stipple) ? p.stipple : D.stipple,
    stippleSize: c(p.stippleSize, 1, 12, D.stippleSize),
    levels: Math.round(c(p.levels, 2, 8, D.levels)),
    stars: c(p.stars, 0, 4, D.stars),
    grain: c(p.grain, 0, 3, D.grain),
    exposure: c(p.exposure, 0.1, 5, D.exposure),
    seed: c(p.seed, 0, 1e6, D.seed),
  };
}
