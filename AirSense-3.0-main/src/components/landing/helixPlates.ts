export interface AirSensePlate {
  id: string;
  title: string;
  metric: string;
  subtitle: string;
  route: string;
  kind: 'plume' | 'bars' | 'contour' | 'wind' | 'sources' | 'forecast';
  series: number[];
  src: string;
}

const NAVY = '#1B1E4A';
const STONE = '#EAE9E2';
const STONE_DARK = '#AFAEA2';
const PAPER = '#F7F6F2';
const CRIMSON = '#D21319';

function renderPlateCanvas(spec: Omit<AirSensePlate, 'src'>, index: number): string {
  if (typeof document === 'undefined') return '';
  const w = 720;
  const h = 480;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) return '';

  // 60% Warm Stone / Chalk Paper Ground
  ctx.fillStyle = index % 2 === 0 ? PAPER : STONE;
  ctx.fillRect(0, 0, w, h);

  // Outer architectural frame hairline
  ctx.strokeStyle = STONE_DARK;
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Header metadata rule
  ctx.fillStyle = NAVY;
  ctx.font = '600 16px "JetBrains Mono Variable", ui-monospace, monospace';
  ctx.fillText(String(index + 1).padStart(2, '0'), 44, 58);

  ctx.fillStyle = 'rgba(27, 30, 74, 0.65)';
  ctx.font = '600 15px "Source Sans 3 Variable", system-ui, sans-serif';
  ctx.fillText(spec.subtitle.toUpperCase(), 82, 58);

  // Subtle horizontal rule under header
  ctx.strokeStyle = 'rgba(27, 30, 74, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(44, 78);
  ctx.lineTo(w - 44, 78);
  ctx.stroke();

  // Headline metric in Midnight Navy + Crimson unit dot
  ctx.fillStyle = NAVY;
  ctx.font = '500 54px "Playfair Display", Georgia, serif';
  ctx.fillText(spec.metric, 44, 152);

  // Small 10% Crimson status indicator square
  ctx.fillStyle = CRIMSON;
  ctx.fillRect(w - 64, 44, 12, 12);

  // Plot frame bounds
  const px0 = 44;
  const py0 = 196;
  const pw = w - 88;
  const ph = 204;

  // Faint horizontal baseline rules (30% Navy ink @ subtle opacity)
  ctx.strokeStyle = 'rgba(27, 30, 74, 0.1)';
  ctx.lineWidth = 1;
  for (let row = 0; row <= 3; row++) {
    const yy = py0 + (ph / 3) * row;
    ctx.beginPath();
    ctx.moveTo(px0, yy);
    ctx.lineTo(px0 + pw, yy);
    ctx.stroke();
  }

  const vals = spec.series;
  const maxVal = Math.max(...vals, 1);

  if (spec.kind === 'plume' || spec.kind === 'forecast') {
    const isForecast = spec.kind === 'forecast';
    ctx.beginPath();
    vals.forEach((v, i) => {
      const x = px0 + (i / (vals.length - 1)) * pw;
      const y = py0 + ph - (v / maxVal) * (ph - 22);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Accent last segment or peak node in Crimson
    const peakIdx = vals.indexOf(maxVal);
    const pkX = px0 + (peakIdx / (vals.length - 1)) * pw;
    const pkY = py0 + ph - (vals[peakIdx] / maxVal) * (ph - 22);

    if (isForecast) {
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = CRIMSON;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const splitIdx = Math.floor(vals.length * 0.65);
      for (let i = splitIdx; i < vals.length; i++) {
        const x = px0 + (i / (vals.length - 1)) * pw;
        const y = py0 + ph - (vals[i] / maxVal) * (ph - 22);
        if (i === splitIdx) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = CRIMSON;
    ctx.beginPath();
    ctx.arc(pkX, pkY, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.kind === 'bars' || spec.kind === 'sources') {
    const count = vals.length;
    const gap = 14;
    const bw = (pw - gap * (count - 1)) / count;
    vals.forEach((v, i) => {
      const bh = (v / maxVal) * (ph - 16);
      const x = px0 + i * (bw + gap);
      const y = py0 + ph - bh;
      ctx.fillStyle = v === maxVal ? CRIMSON : NAVY;
      ctx.fillRect(x, y, bw, bh);
    });
  } else if (spec.kind === 'contour') {
    const cx = px0 + pw * 0.56;
    const cy = py0 + ph * 0.52;
    [22, 46, 74, 104].forEach((r, idx) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.45, r * 0.85, -0.18, 0, Math.PI * 2);
      ctx.strokeStyle = idx === 0 ? CRIMSON : 'rgba(27, 30, 74, 0.35)';
      ctx.lineWidth = idx === 0 ? 3 : 1.5;
      ctx.stroke();
    });
    ctx.fillStyle = CRIMSON;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.kind === 'wind') {
    const cx = px0 + pw * 0.5;
    const cy = py0 + ph * 0.5;
    ctx.strokeStyle = 'rgba(27, 30, 74, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 48, cy + 28);
    ctx.lineTo(cx + 48, cy - 28);
    ctx.stroke();
    ctx.fillStyle = CRIMSON;
    ctx.beginPath();
    ctx.arc(cx + 48, cy - 28, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Footer caption inside plate
  ctx.fillStyle = NAVY;
  ctx.font = '600 18px "Source Sans 3 Variable", system-ui, sans-serif';
  ctx.fillText(spec.title, 44, h - 38);

  return cv.toDataURL('image/png');
}

/** Generate clean editorial vertical inset card placed beside headline line 1. */
export function buildHeroInsetPlate(): string {
  if (typeof document === 'undefined') return '';
  const w = 480;
  const h = 600;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) return '';

  // Deep Midnight Navy field (30% accent contrast block)
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, w, h);

  // Subtle Warm Stone Grey iso-elevation contours
  ctx.strokeStyle = 'rgba(175, 174, 162, 0.22)';
  ctx.lineWidth = 2;
  for (let y = 90; y <= 500; y += 52) {
    ctx.beginPath();
    ctx.moveTo(42, y);
    ctx.bezierCurveTo(160, y - 28, 320, y + 26, 438, y - 10);
    ctx.stroke();
  }

  // Crimson boundary-layer plane across middle (10% accent)
  ctx.strokeStyle = CRIMSON;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(42, 315);
  ctx.lineTo(438, 315);
  ctx.stroke();

  ctx.fillStyle = CRIMSON;
  ctx.beginPath();
  ctx.arc(348, 315, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = STONE;
  ctx.font = '600 22px "JetBrains Mono Variable", ui-monospace, monospace';
  ctx.fillText('216 M PBL', 42, 74);
  ctx.fillText('28.61° N · 77.21° E', 42, 548);

  return cv.toDataURL('image/png');
}

const PLATE_SPECS: Omit<AirSensePlate, 'src'>[] = [
  {
    id: 'ch4',
    title: 'Indo-Gangetic CH₄ Plumes',
    metric: '2.34 ppm',
    subtitle: 'Methane Observatory',
    route: '/map',
    kind: 'plume',
    series: [1.85, 1.88, 1.92, 1.96, 2.08, 2.34, 2.21, 2.15, 2.19],
  },
  {
    id: 'aqi',
    title: 'Urban Air Quality Index',
    metric: '40 Cities',
    subtitle: 'CPCB & Open-Meteo',
    route: '/aqi',
    kind: 'bars',
    series: [110, 142, 188, 248, 165, 92, 134, 210],
  },
  {
    id: 'coal',
    title: 'Damodar Coal Corridor',
    metric: '23.79° N',
    subtitle: 'Hotspot Map',
    route: '/map',
    kind: 'contour',
    series: [1, 2, 3, 4],
  },
  {
    id: 'wind',
    title: 'Boundary Layer Wind Shear',
    metric: '14 km/h SW',
    subtitle: 'Surface Meteorology',
    route: '/weather',
    kind: 'wind',
    series: [12, 14, 11],
  },
  {
    id: 'source',
    title: 'Emission Source Split',
    metric: '8 Classes',
    subtitle: 'Source Attribution',
    route: '/source-analysis',
    kind: 'sources',
    series: [84, 62, 49, 31, 22, 16],
  },
  {
    id: 'forecast',
    title: '7-Day Risk Projection',
    metric: '+7d Horizon',
    subtitle: 'Predictive Analytics',
    route: '/predictions',
    kind: 'forecast',
    series: [190, 198, 205, 202, 214, 226, 232, 241, 245],
  },
  {
    id: 'mumbai',
    title: 'Konkan Coastal Arc',
    metric: '19.07° N',
    subtitle: 'Refining Corridor',
    route: '/map',
    kind: 'contour',
    series: [2, 3, 4],
  },
  {
    id: 'ghazipur',
    title: 'Ghazipur Waste Basin',
    metric: '2,290 ppb',
    subtitle: 'Landfill Monitoring',
    route: '/map',
    kind: 'plume',
    series: [1.9, 1.98, 2.04, 2.18, 2.29, 2.22, 2.16],
  },
  {
    id: 'patna',
    title: 'Patna Mixing Layer',
    metric: '196 AQI',
    subtitle: 'Basin Station',
    route: '/aqi',
    kind: 'bars',
    series: [130, 158, 196, 174, 152, 168],
  },
  {
    id: 'surat',
    title: 'Gujarat Coastal Plumes',
    metric: '21.17° N',
    subtitle: 'Industrial Feed',
    route: '/weather',
    kind: 'wind',
    series: [10, 14, 16],
  },
  {
    id: 'korba',
    title: 'Chhattisgarh Coal Seep',
    metric: '2,180 ppb',
    subtitle: 'Surface Audit',
    route: '/source-analysis',
    kind: 'sources',
    series: [72, 54, 41, 28, 19],
  },
  {
    id: 'lucknow',
    title: 'Awadh Valley Trend',
    metric: '26.85° N',
    subtitle: 'Station Report',
    route: '/reports',
    kind: 'forecast',
    series: [160, 168, 176, 184, 191, 198, 204],
  },
];

export function generateAirSensePlates(): AirSensePlate[] {
  return PLATE_SPECS.map((spec, idx) => ({
    ...spec,
    src: renderPlateCanvas(spec, idx),
  }));
}
