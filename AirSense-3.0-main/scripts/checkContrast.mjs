import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cssPath = path.resolve(__dirname, '../src/index.css');
const css = fs.readFileSync(cssPath, 'utf8');

function extractBlock(selector) {
  const idx = css.indexOf(`${selector} {`);
  if (idx === -1) throw new Error(`Selector "${selector}" not found in src/index.css`);
  const start = css.indexOf('{', idx) + 1;
  let depth = 1;
  let i = start;
  while (i < css.length && depth > 0) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') depth--;
    i++;
  }
  const body = css.slice(start, i - 1);
  const vars = {};
  for (const match of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    vars[match[1]] = match[2].trim();
  }
  return vars;
}

function parseColor(raw, baseRgb = [255, 255, 255]) {
  const s = raw.trim();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    if (hex.length !== 6) throw new Error(`Invalid hex color: ${s}`);
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  const rgba = s.match(/^rgba?\(([^)]+)\)$/i);
  if (rgba) {
    const parts = rgba[1].split(',').map((p) => Number(p.trim()));
    const [r, g, b] = parts;
    const a = parts.length >= 4 && !Number.isNaN(parts[3]) ? parts[3] : 1;
    return [
      Math.round(r * a + baseRgb[0] * (1 - a)),
      Math.round(g * a + baseRgb[1] * (1 - a)),
      Math.round(b * a + baseRgb[2] * (1 - a)),
    ];
  }
  throw new Error(`Unsupported color format: ${s}`);
}

function srgbToLinear(c) {
  const n = c / 255;
  return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
}

function luminance(rgb) {
  return 0.2126 * srgbToLinear(rgb[0]) + 0.7152 * srgbToLinear(rgb[1]) + 0.0722 * srgbToLinear(rgb[2]);
}

function contrastRatio(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const lightVars = extractBlock(':root');
const darkVars = extractBlock('.dark');

const checks = [
  { theme: 'light', vars: lightVars },
  { theme: 'dark', vars: darkVars },
];

let failures = 0;

for (const { theme, vars } of checks) {
  const bg = parseColor(vars['--color-bg']);
  const sidebar = parseColor(vars['--color-sidebar']);
  const surface = parseColor(vars['--color-surface']);
  const elevated = parseColor(vars['--color-surface-2']);
  const primarySoftOnSurface = parseColor(vars['--color-primary-soft'], surface);
  const badgeGreenBg = parseColor('rgba(16, 185, 129, 0.12)', surface);
  const badgeAmberBg = parseColor('rgba(245, 158, 11, 0.12)', surface);
  const badgeOrangeBg = parseColor('rgba(249, 115, 22, 0.12)', surface);
  const badgeRedBg = parseColor('rgba(239, 68, 68, 0.12)', surface);

  const pairs = [
    ['--color-text on --color-bg', '--color-text', bg, 4.5],
    ['--color-text on --color-surface', '--color-text', surface, 4.5],
    ['--color-text on --color-surface-2', '--color-text', elevated, 4.5],
    ['--color-text-secondary on --color-bg', '--color-text-secondary', bg, 4.5],
    ['--color-text-secondary on --color-sidebar', '--color-text-secondary', sidebar, 4.5],
    ['--color-text-secondary on --color-surface', '--color-text-secondary', surface, 4.5],
    ['--color-text-secondary on --color-surface-2', '--color-text-secondary', elevated, 4.5],
    ['--color-text-muted on --color-bg', '--color-text-muted', bg, 4.5],
    ['--color-text-muted on --color-sidebar', '--color-text-muted', sidebar, 4.5],
    ['--color-text-muted on --color-surface', '--color-text-muted', surface, 4.5],
    ['--color-text-muted on --color-surface-2', '--color-text-muted', elevated, 4.5],
    ['--color-text-muted on --color-primary-soft', '--color-text-muted', primarySoftOnSurface, 4.5],
    ['--color-primary-text on --color-surface', '--color-primary-text', surface, 4.5],
    ['--color-primary-text on --color-surface-2', '--color-primary-text', elevated, 4.5],
    ['--color-primary-text on --color-primary-soft', '--color-primary-text', primarySoftOnSurface, 4.5],
    ['--color-primary-contrast on --color-primary-bg', '--color-primary-contrast', parseColor(vars['--color-primary-bg']), 4.5],
    ['--color-primary-contrast on --color-primary-bg-hover', '--color-primary-contrast', parseColor(vars['--color-primary-bg-hover']), 4.5],
    ['--color-good-text on --color-surface', '--color-good-text', surface, 4.5],
    ['--color-moderate-text on --color-surface', '--color-moderate-text', surface, 4.5],
    ['--color-warning-text on --color-surface', '--color-warning-text', surface, 4.5],
    ['--color-critical-text on --color-surface', '--color-critical-text', surface, 4.5],
    ['--color-prediction-text on --color-surface', '--color-prediction-text', surface, 4.5],
    ['--color-good-text on --color-surface-2', '--color-good-text', elevated, 4.5],
    ['--color-moderate-text on --color-surface-2', '--color-moderate-text', elevated, 4.5],
    ['--color-warning-text on --color-surface-2', '--color-warning-text', elevated, 4.5],
    ['--color-critical-text on --color-surface-2', '--color-critical-text', elevated, 4.5],
    ['--color-good-text on .badge-green', '--color-good-text', badgeGreenBg, 4.5],
    ['--color-moderate-text on .badge-yellow', '--color-moderate-text', badgeAmberBg, 4.5],
    ['--color-warning-text on .badge-orange', '--color-warning-text', badgeOrangeBg, 4.5],
    ['--color-critical-text on .badge-red', '--color-critical-text', badgeRedBg, 4.5],
    ['--chart-tick on --color-surface', '--chart-tick', surface, 4.5],
    ['--color-border-strong UI boundary on --color-surface', '--color-border-strong', surface, 1.2],
  ];

  // Check UI-level semantic fills (dots/icons/large numbers) at >= 3.0 where applicable in dark mode
  if (theme === 'dark') {
    pairs.push(
      ['--color-good (large/dot) on --color-surface', '--color-good', surface, 3.0],
      ['--color-moderate (large/dot) on --color-surface', '--color-moderate', surface, 3.0],
      ['--color-warning (large/dot) on --color-surface', '--color-warning', surface, 3.0],
      ['--color-critical (large/dot) on --color-surface', '--color-critical', surface, 3.0],
    );
  }

  console.log(`\n=== Contrast Audit (${theme.toUpperCase()}) ===`);
  for (const [label, fgToken, bgRgb, minRatio] of pairs) {
    const fgRgb = parseColor(vars[fgToken], bgRgb);
    const ratio = contrastRatio(fgRgb, bgRgb);
    const pass = ratio >= minRatio;
    const status = pass ? 'PASS' : 'FAIL';
    console.log(`${status}  ${ratio.toFixed(2)}:1 (min ${minRatio}:1)  ${label}`);
    if (!pass) failures++;
  }
}

if (failures > 0) {
  console.error(`\nContrast audit failed with ${failures} violation(s).`);
  process.exit(1);
}

console.log('\nAll theme contrast pairs meet WCAG AA requirements.');
