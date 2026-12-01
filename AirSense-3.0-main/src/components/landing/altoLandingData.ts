import { INDIA_OUTLINE, type LatLng } from '@/components/cinematic/geo/indiaOutline';

export type BasinShape = {
  id: string;
  year: string;
  name: string;
  region: string;
  altitude: string;
  sensor: string;
  tags: string[];
  blurb: string;
  d: string;
  box: [number, number, number, number];
};

export type SpectralCard = {
  label: string;
  name: string;
  body: string;
  color: string;
  pattern: 'wave' | 'chevron' | 'scale' | 'dots' | 'diamond' | 'check';
  ink?: string;
  modalityIndex?: number;
};

export type PipelineStep = {
  title: string;
  body: string;
  stat: string;
  icon: 'orbit' | 'filter' | 'sync' | 'wind' | 'model' | 'dispatch';
  tone: 0 | 1 | 2 | 3;
};

export type ModalitySpec = {
  name: string;
  shortLabel: string;
  color: string;
  fillHex: string;
  intensity: number;
  notes: string;
  protocol: string;
  route: string;
};

export const MAP_W = 1000;
export const MAP_H = 394.4;

/** Convert geographic lat/lon to equirectangular 1000 x 394.4 SVG space (84° N to 58° S). */
export function geoToMap(lat: number, lng: number): [number, number] {
  const x = ((lng + 180) / 360) * MAP_W;
  const y = ((84 - lat) / 142) * MAP_H;
  return [x, y];
}

function buildPoly(coords: LatLng[]): { d: string; box: [number, number, number, number] } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const pts = coords.map((pt) => {
    const [x, y] = geoToMap(pt.lat, pt.lng);
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return {
    d: `M${pts.join('L')}Z`,
    box: [minX, minY, maxX, maxY],
  };
}

export const INDIA_FULL_GEO = buildPoly(INDIA_OUTLINE);

// Distinct regional basin polygons across India for smooth MorphSVG transitions + camera focus
const INDO_GANGETIC_BASIN: LatLng[] = [
  { lat: 31.8, lng: 74.2 },
  { lat: 30.8, lng: 78.2 },
  { lat: 28.9, lng: 81.8 },
  { lat: 26.8, lng: 85.4 },
  { lat: 25.1, lng: 86.2 },
  { lat: 24.4, lng: 82.8 },
  { lat: 25.6, lng: 78.4 },
  { lat: 27.1, lng: 75.2 },
  { lat: 29.4, lng: 73.6 },
];

const CHOTA_NAGPUR_BELT: LatLng[] = [
  { lat: 25.4, lng: 82.2 },
  { lat: 25.8, lng: 86.4 },
  { lat: 24.1, lng: 88.3 },
  { lat: 21.4, lng: 87.1 },
  { lat: 20.6, lng: 84.1 },
  { lat: 21.8, lng: 81.2 },
  { lat: 23.9, lng: 81.0 },
];

const WESTERN_COASTAL_BASIN: LatLng[] = [
  { lat: 24.1, lng: 69.2 },
  { lat: 24.6, lng: 73.2 },
  { lat: 21.9, lng: 74.6 },
  { lat: 18.8, lng: 74.2 },
  { lat: 16.9, lng: 73.6 },
  { lat: 18.4, lng: 72.5 },
  { lat: 20.9, lng: 72.4 },
  { lat: 21.6, lng: 70.1 },
  { lat: 23.2, lng: 68.7 },
];

const BASIN_IGP = buildPoly(INDO_GANGETIC_BASIN);
const BASIN_CNB = buildPoly(CHOTA_NAGPUR_BELT);
const BASIN_WCB = buildPoly(WESTERN_COASTAL_BASIN);

export const CORRIDOR_STEPS: BasinShape[] = [
  {
    id: 'igp',
    year: '2024',
    name: 'Indo-Gangetic Basin',
    region: 'Delhi-NCR · Ghaziabad · Panipat',
    altitude: '216 m ASL',
    sensor: 'CPCB Surface + CH₄ Orbit',
    tags: ['PM2.5 Inversion', 'Stubble Aerosol', 'Landfill Plume'],
    blurb: 'Winter thermal inversions trap particulates and landfill methane across forty million residents.',
    d: BASIN_IGP.d,
    box: BASIN_IGP.box,
  },
  {
    id: 'cnb',
    year: '2025',
    name: 'Damodar Coal Belt',
    region: 'Jharia · Bokaro · Talcher',
    altitude: '340 m ASL',
    sensor: 'SWIR Spectral Pass',
    tags: ['Coalbed Seep', 'Thermal Stack', 'Fugitive CH₄'],
    blurb: 'Persistent shortwave-infrared anomalies tracked over opencast mining and captive thermal corridors.',
    d: BASIN_CNB.d,
    box: BASIN_CNB.box,
  },
  {
    id: 'wcb',
    year: '2026',
    name: 'Konkan Coastal Arc',
    region: 'Mumbai · Uran · Jamnagar',
    altitude: '14 m ASL',
    sensor: 'Sea-Breeze Advection',
    tags: ['Offshore Gas', 'Refinery Flare', 'NO₂ Plume'],
    blurb: 'Diurnal coastal wind reversals cycle petrochemical and urban plumes along the Arabian Sea corridor.',
    d: BASIN_WCB.d,
    box: BASIN_WCB.box,
  },
];

// Natural Earth land outline in 1000 x 394.4 equirectangular space (84 N to 58 S)
export const WORLD_LAND_PATH =
  'M311.8 382.9l3.6 1.7l3.9 0.7l-1.2 1.4l-2.7 0.1l-1.4-1l-0.9 1.2l-2.4 0.8l-7.9-1.5l-3.5-1.6l-2.9-1.5l-3.8-3.1l9.9 3.4l1.4-1.2l0.9-1.9l2.6-1.2l2 0.3zM695.2 371.4l-4.2 0.2l0.5-3.2l1.8 0.9l2.6 0.3zM898.8 271.6l1 2.1l1.8-1l2.2 2.3l-0.3 1.2l0.6 2.4l0.4 1.4l0.7 0.3l0.8 2.4l-0.3 1.4l0.9 1.9l6.9 4l-0.4 0.6l1.6 1.8l1.1 3l1.1-0.6l1.1 1.2l0.7-0.4l0.5 2.9l5.4 5l0.8 2.3l-0.1 3.3l1.3 2.3l-1.9 9.8l-1.2 2.6l-2.1 1.3l-3.8 7.3l-0.9 4.9l-1.6 1l-3.1 0.1l-2.6 1.1l-3 2.3l-4-1.8l0.5-1.4l-1.6 0.5l-2.4 2l-8.2-2.2l-1.8-1.7l-1.2-3.5l-1.4-1.1l-2.6-0.3l0.9-1.4l-0.7-2.1l-1.4 2l-2.4 0.5l1.4-1.6l1.5-2.9l-0.2-2.1l-2.3 2.4l-1.7 0.9l-1.1 2.2l-2.1-1.1l0.1-1.5l-3.2-3l0.5-0.7l-8.2-3.1l-5 0.3l-6.7 1.9l-2.7-0.2l-5.3 2.1l-1.6 2.6l-10.5 0.2l-1.6 1.5l-0.8-0.1l-2.8 1.6l-3.8-0.1l-4.5-2.3l0.1-1.6l1.8-1l0.3-2.9l-2.3-6l0.2-1.6l-1.2-1.8l-3.6-7.5l1.2 1.2l-0.9-2.6l2.2 1.9l0-1.4l-2.3-3.9l1.2-3.7l-0.3-1.6l1.2-2l0.2 2.1l1.2-1.9l5.7-3.2l2 0.2l5.1-2.2l4.4-0.8l3.9-4.1l0.2-2.6l1.9-2.4l1.2 2.4l1.2-0.6l-1-1.3l0.8-1.3l1.3 0.6l0.3-2.1l2.2-2.5l1.4-0.5l0-0.7l1.2 0.3l0.1-0.7l2.6-0.8l3.6 2.9l3.5 0.3l-0.6-1.5l1.3-2.2l1.3-0.8l-0.5-0.7l1.2-1.5l1.7-1l1.4 0.3l2.4-0.5l-0.1-1.4l-2-1l1.5-0.4l3.3 1.9l2.3 0.7l0.8-0.3l1.7 0.9l3.3-1.1l1.3 1.3l-1.8 2.7l-0.9 0l0.3 1.2l-1.8 2.7l0.2 0.8l7.8 5l2.2 0.7l0.4 0.9l2.7 0.9l1.8-0.9l2.3-6.5l-0.5-3.7l0.9-2.7l-0.4-0.9l1.2-3.8l1.1-1l0.8 1.3l0.1 1.8l0.7 0.3l0.2 1.2l1 1.4zM725.6 216.1l-2.4 0.7l-1.3-2.3l-0.5-3.9l1.2-4.6l2 1.6l2.6 4.8l-0.4 2.9zM827.4 228.3l3.1 2.5l-3.2 0.4l-1 1.8l0.1 2.6l-2.6 1.9l-0.1 2.7l-1.1 4.3l-0.4-1l-3.1 1.2l-1.1-1.7l-2-0.1l-1.4-0.9l-3.3 1l-1-1.3l-4.1-0.2l-0.5-3.7l-1.3-0.8l-1.4-2.4l-0.4-2.4l0.4-2.6l1.6-1.8l2.1 0.9l2.1-0.5l0.6-2.4l4.5-1.1l4.4-5l4.5-3.4l1.4-2.2l1.2 0l1.4 1.4l0.1 1.2l4.2 1.6l-0.2 1.1l-1.9 0.1l0.5 1.4l-2.1 0.9l-1.5 2.5l2 2.7zM0 41.8l14.1 4.9l-0.2 1.7l1.8 0.7l-0.6-2l7.5 0.4l5.5 2.6l-2.8 1.2l-4.5 0.3l-0.1 2.7l-1.1 0.6l-2.6-0.1l-5.8-1.8l-0.7-1.2l-2.8-0.5l-3.1 0.4l-1.5-1l0.6-1l-3.4 0.6l1.3 1.4l-1.6 1.1l1000 0l-3.6 1.3l-3.6-0.2l2.5 1.4l1.7 2.3l1.2 0.8l0.4 1.1l-0.7 0.8l-5.2-0.6l-10.3 2.4l-8.2 3.6l-1.1 1.3l-3.9-1.9l-7.3 2.2l-1.2-1.1l-2.7 1.2l-3.7-0.4l-0.9 1.9l-3.4 2.6l0.1 1.2l3.2 0.6l-0.4 4l-2.5 0.1l-1.2 2.4l1.1 1.2l-4.8 1.4l-1 3.1l-4.1 0.7l-0.9 2.8l-4 2.6l-1-1.9l-2.7-10.2l1.3-3.9l2.3-1.6l0.2-1.3l4.3-0.6l9.7-6.4l5-2.2l2.3-3.9l-3.4 0.2l-1.7 2.3l-7 3.1l-2.3-3.5l-7.2 1l-6.9 4.6l2.3 1.7l-10.5 1.1l0.2-2.1l-4.3-0.4l-3.5 1.4l-8.5-0.5l-9.1 0.8l-19.7 12l4.4 0.4l1.4 1.7l2.7 0.6l1.8-1.4l3 0.2l4 3.1l0.1 2.3l-2.2 2.8l-0.2 3.3l-1.2 4.5l-4.2 4l-1 1.9l-9.3 8.1l-3.7 1.6l-1.7 0l-1.8-1.3l-3.7 2l-0.4 1l-1.1-0.2l-1.2 0.9l-0.8 1l0.1 2l-6 3.1l-0.5 1.5l2.7 1.7l2.4 3.3l0.7 1.8l0 3.2l-1 1.5l-4.8 1.7l-2.5 0.2l-0.3-1.5l0.6-2.1l-1.3-2.9l2.1-0.4l-1.9-2.4l-1.4-0.6l-1.1 0.8l-0.1-0.5l-1.5-0.7l1.4-1.6l0.3-2.4l-2.9-1.1l-3.9 0.8l-2 1.3l-3 0.8l1.4-1.3l-0.5-1.1l2.2-1.9l-1.5-1.4l-5.6 2.9l-1.7 1.8l-2.7 0.1l-1.4 1.3l1.4 1.9l2.3 0.5l0.1 1.2l2.2 0.8l3.1-2l2.5 1.1l1.8 0.1l0.4 1.4l-3.9 0.8l-1.3 1.5l-2.7 1.4l-1.4 2l3 1.5l1.1 2.7l3.5 4.7l0 2.1l-1.8 0.7l0.7 1.5l1.6 0.9l-1.1 4.4l-1.5 0.3l-6.9 9.9l-7.7 4.9l-3.1 0.4l-1.7 1.2l-1-0.9l-1.5 1.4l-6.9 1.8l-0.9 2.9l-1.6 0.2l-0.7-2l0.7-1.1l-3.8-0.9l-5 2.8l-2.3 2.7l-0.6 1.9l4.7 6.6l2.5 1.7l1.7 2.2l1.3 5.1l-0.4 4.9l-5.5 3.6l-5.7 4.9l-1-1.7l0.8-1.9l-2.1-1.6l-2.3-0.4l-2.5-4.3l-2.5-1.3l-2.4 0.1l0.4-2.2l-2.5 0l-0.2 3l-2.4 6.6l0.2 2l1.8 0.1l1.7 4.9l1.5 1.6l1.7 0.3l3.7 3.4l1.2 1.8l0.3 5.8l1 0.7l1 3.4l-1.9 0.2l-6-4.2l-0.3-1.5l-1.6-1.8l-0.4-2.3l-1-1.5l0.3-2l-0.6-1.2l-4.4-5.4l-0.4 1.7l-0.6-1.6l1.2-4.4l-0.3-2l0.8-2.1l-0.9-1.7l0.2-3l-1.1-1.5l-1.4-6.8l-1.2-2.3l-5 3.4l-3.3-0.9l1-3.5l-0.6-2.6l-2.2-3.2l0.4-1l-1.7-0.3l-1.9-2.3l-1.5-4.2l-1.2-1.6l-2.5-0.1l0.2 1.1l-0.8 1.6l-3.5-0.6l-0.4 1l-5.3 0.5l0.2 2.1l-1.5 1.7l-4 1.8l-3.1 3.3l-4.9 3.6l0 1.2l-5.2 1.9l-0.8 2.1l0.7 5.9l-1.2 2.6l0 4.8l-1.4 0.1l-1.3 2.1l0.9 0.9l-2.6 0.8l-0.9 1.9l-1.1 0.8l-2.6-2.6l-2.4-6.7l-2.4-4l-1.2-5.2l-2.5-3.8l-2-8.9l-0.6-6l-4 1.7l-2-0.4l-3.6-3.3l1.4-1l-0.9-1.1l-3.2-2.4l-2.1-0.7l-0.8-2l-2.1-2.1l-13.6 1l-11.4-1.9l-1.1-3.4l-1.4-0.5l-4.9 1.9l-3.4-0.9l-2.8-2.2l-2.7-0.8l-3.9-6.3l-1.5 0.4l-1.8-0.9l-1 1.1l-1.6-0.1l2.3 6.3l3.7 2.8l-0.1 2.1l1.9 3.3l-0.1-2.1l0.7-1.4l0.8-0.3l0.8 0.9l-0.6 3.2l1.2 1.7l6.1-0.3l6.6-6.3l0.1 4.1l1.2 1.9l1.6 1l3.6 0.9l2 2.5l1 0.3l0 0.7l-3.6 5.2l-1.3-0.2l-0.6 0.7l-0.3 3.6l-1.3 0l-1.8 1l-0.9 2l-1.7 0l-1.1 0.7l0 1.1l-1.3 0.8l-1.5-0.3l-5.2 1.8l-0.6 2.2l-7.2 2.5l-2.5 1.9l-2 0l-1.7 1.2l-4.8 0.8l-1.7 1.7l-4.2 0.1l-0.7-1.6l0-1.5l-1.8-4l0.6-0.2l-0.4-4.2l-4-5.2l-0.8-2.3l-1.9-1.9l-1.2-0.5l-1.9-2.6l-0.2-3.6l-1.6-3.1l-2.8-1.6l-1.5-3.7l-5-6.8l-1.4 0l0.8-4l-2.8 5.1l-2.2-2.1l-1.9-4l0.8 3.2l3.8 7.1l4.4 6.2l-0.5 0.5l0.1 1.8l3.7 3l0.9 2.7l-0.6 0.6l0.4 2.8l1 3.3l2.6 1.7l2.4 5.8l5.3 4l5.9 5.8l-0.1 1.2l-1.5 0.6l2.1 1.3l1.7 2.3l1.4 0l10.5-2.6l2.5-0.1l5.1-1.7l-0.2 3.9l-4.4 10.6l-4.8 7.2l-3.3 3.8l-9.5 7.1l-4.3 5.5l-1.9 1.1l-0.7 1.2l-1.1 0.2l-1.8 4.9l-1.1 0.9l-1.3 3.4l0.2 1.6l1.8 1l-0.7 4.6l2.1 4.5l1 0.6l0.4 1.2l0.4 9.6l0.5 1.3l-1.9 4l-1.8 1.7l-5.7 2.4l-7.3 6.1l-0.2 2l1.3 2.1l0.6 2.4l0.5-0.1l-0.5 4l0.6 0.5l-0.4 1.1l-8 4.5l0.2 1.2l0.7 0.2l-1.2 5.7l-0.7 1.3l-2.5 1.8l-3.5 4.8l-5.1 4.6l-2.1 1.2l-4.3 1.3l-0.4 0.7l-1.7-0.4l-1.4 0.5l-3-0.5l-2.8 0.2l-8.2 2.7l-3.3-2.3l-0.2 0.4l-0.3-0.8l0-1.6l-0.9-1.9l0.9-0.5l-0.1-2.1l-5.2-8.6l-2.1-2.1l-1-2l-2.3-9l-0.4-4.8l-2.5-3.5l-2.1-5.1l-2.2-2.7l-0.5-3.9l1.5-6.1l1.6-3.7l2.5-3l0.1-3.7l-2.2-4.3l1-1.7l-1.4-4.5l-1.4-1.8l0.2-0.5l-1.1-3l-7-8l-1.7-2.9l2-5.9l-0.6-0.4l1.4-5.3l-1.1-1.8l-1.2-0.5l-1.3-1.7l0-0.7l-2.9 1l-4.3 0.4l-2.4-3.8l-2-1.8l-6.8 0.4l-10.7 3.9l-2.4-0.7l-5-0.5l-9.3 2.2l-2.8-1.3l-6.8-5.4l-2.7-1.3l-1.5-1.5l-0.8-3.1l-3.7-3.6l-0.7-1.9l-2.3-1.6l-1.2-0.2l-1.4-1.8l-0.7-2.7l0.4-1.2l-1.2-2.2l-1.4-1l1.3-0.5l2-3.4l-0.3-1.5l0.8-1.4l0.3-2.6l-0.6-4.1l0.3-1.4l-2.2-2.5l0.3-2.5l1.9-2.2l-0.2-0.9l1-2l2.5-2.2l1.8-4.8l1.8-1l1.8-2.8l1.4-1.1l2.6-0.4l5.9-4.9l-0.7-3.5l1.5-3.8l1.8-1.9l4.8-2.4l2.7-4.6l2.1 0l1.6 1.2l2.7-0.2l4.1 0.6l2.6-1.5l3-0.5l4.5-1.9l9.3-0.8l1.4 0.4l2.6-1l6 0.4l3-1.1l2 0.3l-0.1 1.4l2.3-1l0.2 0.5l-1.4 1.4l0 1.3l1 0.7l-0.4 2.4l-1.8 1.4l0.5 1.5l1.5 0l0.7 1.4l1 0.4l3.3 0.9l3.5 0.3l3.6 1.2l1.3 2.5l6.5 1.7l2.9 1.4l2.7-2l-0.6-2.2l0.8-1.3l2-1.3l1.9-0.4l3.8 0.6l0.9 1.2l4.7 0.8l0.7 0.9l3.7 0l6.7 2l3.3-1.7l2.4-0.2l2 0.3l0.8 1.4l0.6-0.9l4.4 0.8l2.2-1.6l1.1-3.6l2.9-5l-0.3-2.1l0.7-1.2l-1-1.2l1-1.1l-1.6 0.3l-2.4-0.7l-1.9 1.6l-4.2 0.3l-2.2-1.5l-3-0.1l-0.7 1.2l-1.9 0.3l-2.7-1.4l-3 0l-1.7-2.8l-2-1.5l1.4-2.2l-1.8-1.3l3.1-2.6l4.3-0.2l1.1-2.1l5.3 0.4l3.4-1.8l3.2-0.8l4.6 0l8.8 3l5.6-0.2l3.3-1.4l0.4-1.2l-0.7-1.9l-13.2-7.2l2-0.5l2.3-2.3l-1.6-1.1l4.1-1.1l0-0.7l-9.2 1.8l-2.4 1l0.2 1.7l1.3 0.7l2.9-0.2l-0.6 1l-3 0.5l-3.8 1.6l-1.5-0.6l0.6-1.3l-3.1-0.8l3.2-1.4l-0.8-0.7l-4.3-0.7l-0.2-1l-2.6 0.3l-3.2 3.6l0.1 0.7l-1.4 0.6l-0.8-0.2l-0.8 3.3l-1.4 1.2l-1 2l1.2 2.6l2.4 0.9l-0.5 0.7l-3.3 0.1l-3.5 2.4l-0.8-1.9l-3.2-0.3l-3.3 0.7l1.9 1.6l-1.4 0.4l-1.6 0l-1.4-1.4l-0.5 0.6l0.6 1.7l1.4 1.3l-1.1 0.6l2.9 2.1l0.1 1.5l-2.6-0.7l0.8 1.4l-1.7 0.3l1 2.5l-1.8 0l-2.3-1.2l-1.5-4.1l-2.5-2.8l-0.8-1.6l-1.5-1l-0.2-1.3l0.6-2.8l-0.5-0.4l-1.4-1.1l-7.9-3.4l-2.3-2.1l0.5-0.2l-1.3-1.1l0-1l-1.8-0.4l-0.8 1.2l-0.9-0.9l0.1-1l0.7-0.3l-2.2-0.4l-2.3 1l-0.1 2.1l0.9 1.5l2.6 1.4l1.4 2.3l3.1 2.2l2.1 0l0.7 0.6l-0.8 0.5l4.6 1.9l2.6 2l-0.5 0.9l-1.5-1.3l-2.4-0.4l-1.2 1.8l2 1l-0.3 1.5l-1.2 0.1l-1.5 2.4l-1.1 0.2l1.1-2.9l-1.9-3l-4.9-3.2l-2.1-0.2l-2.2-1.2l-4.4-3.4l-0.9-2.8l-3.6-1.2l-6.6 3.4l-5.4-0.7l-4.1 0.9l-0.2 3.3l-2.6 1.8l-3.5 0.6l-3.1 4.7l1.1 1.6l-1.6 1.3l-0.6 1.8l-2.1 0.5l-2 2.2l-6.1-0.1l-2.8 2.1l-1.4-0.3l-1.8-2.5l-2.6-0.4l-1.1 0.7l-2.9-0.1l0.1-3.9l-1.2-0.2l-0.7-1.1l0.3-1.8l1.1-1l0.7-2.8l-0.7-3.1l0.1-2l-1.1-1.2l3.9-2l10.1 1l6.8-0.1l1.5-1.7l0.5-5.5l-4.9-4.3l-4.3-1.1l-0.3-2l3.6-0.6l4.7 0.7l-0.9-3.1l2.7 1.2l6.4-2.2l0.9-2.3l6-1.9l2.5-4l3.8-1.2l2.3 0.1l0.5-0.6l2.3-0.2l0.6 0.6l1.8-1.3l-0.7-2.6l-1.1-1.6l-0.1-2.8l1.2-1.6l2.5-0.2l3.2-1.5l-0.1 1.4l-0.8 0.9l0.3 0.8l1.5 0.4l-0.7 1.1l-0.8-0.4l-2 2l0.8 2.5l2.8 0.6l0 1l4.4-1.3l4.4 2l9.8-3l2.7 0.4l0.2 0.7l2.7 0l0.6-1.2l3.9-0.9l-0.5-4.4l1.3-1.7l2.7-1l2.2 2.1l2.2-0.1l0.9-3.7l-1.1 0.3l-1.7-1l-0.3-1.6l7-1.2l5.9 0.4l3.2-1.5l-2.9-1.3l-5.1 0.2l-9.4 1.6l-1.6-1.5l-2.7-0.9l0.6-2.8l-1.3-2.5l1.3-1.6l2.5-1.7l8.2-3.6l-0.2-1.2l-3.9-1.3l-4.8 0.8l-2.7 1.9l0.5 1.7l-9.8 4.6l-2 3.9l1.9 2l2.7 1.5l-2.6 3.2l-2.9 0.6l-1 4.7l-1.6 2.6l-3.4-0.3l-1.5 2.2l-3.2 0.1l-0.9-2.6l-4.5-7.1l-1.8-1.7l-5.5 3.3l-3.7 0.6l-3.9-1.4l-1-3l-0.8-6.4l2.5-1.8l7.4-2.3l5.4-2.9l11.8-9.2l12.3-5.6l6.1-1.2l4.6 0.1l4.2-2.3l10-0.4l8.7 2l-3.6 0.8l3.1 1.7l2.9-1l4.5 1.7l7.6 0.7l10.5 3.1l2.2 1.4l0.1 1.8l-3 1.5l-4.6 0.7l-12.4-2.1l-2 0.3l4.5 2.1l0.4 4.1l5.7 1.6l0.4-1.4l-1.8-1.2l1.9-1l6.7 1.7l2.3-0.7l-1.8-2l6.4-2.7l2.6 0.1l2.6 1l1.6-1.9l-2.3-1.7l1.3-1.6l-2-1.7l7.8 0.9l1.6 1.5l-3.6 0.4l0.1 1.5l2.1 0.9l4.3-0.6l0.7-1.7l15.5-3.7l2.1 0.1l-2.7 1.7l3.4 0.3l2-1l5.2-0.1l4.1-1.1l3.2 1.7l3.2-1.9l-3-1.6l1.5-0.9l8.2 0.8l13.9 4.1l1.9-1.5l-2.9-1.4l0-0.6l-3.4-0.3l0.9-1.3l-1.5-3.1l5.1-2.5l1.8-2.5l2.1-0.6l7.3 0.8l0.6 1.5l-2.6 2.3l1.7 0.9l0.9 1.9l-0.6 3.8l3 1.7l-1.2 1.9l-5.4 3.9l3.2 0.4l1.1-1l3-0.7l0.8-1.4l2.4-1.3l-1.6-1.6l1.3-1.8l-3.1-0.2l-0.7-1.6l2.3-2.8l-3.6-2.2l4.9-1.9l-0.6-2l1.4 0l1.4 1.5l-1.1 2.7l3 0.5l-1.3-2l4.7-1.1l5.8-0.2l5.1 1.6l-2.5-2.3l-0.3-2.9l17.6-0.8l-2.3-1.5l3.2-1.8l3.2-0.1l5.4-1.4l7.4-0.3l0.9-0.8l7.3-0.3l2.2 0.7l6.3-1.5l5.1 0l0.8-1.2l2.6-1.2l6.6-1.1l4.7 0.9l-3.8 0.7l6.3 0.4l0.8 1.4l2.5-0.7l8.1 0l6.3 1.4l2.2 1l-0.7 1.5l-12.4 3.2l7.5 1.1l2.5-0.6l1.5 1.8l1.2-0.7l4.4-0.4l8.9 0.4l0.7 1.3l11.6 0.4l0.2-2.1l10.3 0.5l4.5 1.5l1.3 1.7l-1.7 1.2l3.5 2.2l4.4 1.1l2.7-2.9l4.4 1.2l4.8-0.7l5.3 0.8l2.1-0.7l4.5 0.4l-2-2.6l3.7-1.2l25.1 1.8l2.3 1.6l7.3 2.1l11.2-0.5l5.6 0.5l2.3 1.1l-0.4 2.1l3.5 0.8l3.7-0.6l10.1 0.5l5.3-0.4l4.8 2.5l3.5-0.9l-2.3-1.7l1.3-1.3l8.8 0.8l5.8-0.2l8 1.4zM248.5 40.3l0 2.8l3.7-2.2l3.3 1.8l-0.8 2.1l2.7 1.9l2.9-2l2-2.4l0.1-3.1l8.1 0.6l3.7 1.4l0.2 1.4l-2.1 1.5l2 1.5l-0.4 1.3l-5.4 2l-3.9 0.4l-2.8-0.9l-4.4 5l-3.2 1.9l-4 0.2l-2.2 1.1l-0.1 1.8l-3.3 0.4l-3.4 2.2l-3 3.2l-1.1 2.2l-0.1 3.2l4.1 0.5l2.5 4.7l3.9-0.6l5.2 1.2l4.7 2.4l6.5 1.9l7.6 0.4l-0.5 2.4l0.9 2.8l2 3.1l4.1 2.7l2.2-0.9l1.5-2.9l-1.5-4.4l-1.9-1.4l4.4-1.3l3.1-2l1.6-1.9l-0.2-1.9l-1.9-2.3l-3.4-2.1l3.3-2.9l-1.2-2.5l-1-4.4l2-0.6l7.6 1l2.3-0.7l6 2.5l0.8 1.1l5 0.2l-0.1 2.4l0.9 3.5l2.6 0.4l2 1.6l4-1.5l2.7-3.1l1.8-1.3l8.9 9.4l-1.2 1.7l6.2 3.2l4.5 0.7l1.7 0.9l1.1 2.3l2.2 0.4l1.1 1.1l0.2 3.1l-4 2l-4.6 1l-3.5 2.3l-4.7 0.4l-5.9-0.6l-7 0.2l-2.4 2l-3.5 1.2l-7.2 6.3l2.3-0.5l4.5-3.6l5.8-2.3l4.2-0.3l2.4 1.3l-2.6 1.9l1.8 5.1l3.6 1.4l4.6-0.4l2.8-3.1l0.2 2l1.8 1l-3.5 1.8l-8.9 2.8l-3.1 2l-2.1-0.2l-0.1-2.4l4.8-2.3l-7.5 0.5l0.5 0.9l-8.8 3.1l-1.6 1.8l-0.3 1.9l0.9 1.5l1.1 0.1l-0.3-1l0.9 0.6l-0.2 0.8l-8.1 1.1l-2.3 0.8l4-0.5l0.9 0.5l-3.9 0.9l-1.7-0.4l-0.9 0.8l0.9 0.1l-0.6 2l-2.1 2.2l-0.2-0.7l-1.5-0.9l1.3 3.1l-2.4 3.3l0.6-2l-1.5-1.1l-0.3-2.3l-0.5 1.2l0.6 1.7l-1.8-0.4l1.9 0.9l0.1 2.6l0.8 0.2l0.6 3.8l-1.7 2l-2.9 0.9l-1.8 1.6l-1.4 0.2l-1.4 1l-0.4 0.9l-3.1 1.8l-2.8 3l-0.5 2l0.5 1.9l2.2 4.3l1.3 4.5l-0.2 2.9l-0.7 1.7l-2.2 0l-0.4-1.2l-1.1-0.6l-3.2-5.6l0.6-1.9l-0.8-1.5l-2.1-2.3l-1.1-0.5l-2.8 1.3l-3.6-2.1l-7.7 0.2l-1.2 0.4l1.1 2.5l-2.6 0.5l-2-0.1l-2.1-1.5l-2.4 0.3l-2.1-0.6l-1.7 0.2l-2.3 0.6l-2.6 2.1l-2.7 1.2l-2.2 2.6l0.1 3.2l0.6 1l-1.6 4.4l-0.5 5.1l1.9 5l1.9 2.1l0.6 1.6l1.1 1.3l3 0.8l1.1 1.1l6.6-1.5l3.6-1.6l1.3-4.8l4.8-1.4l4.2-0.1l0.7 0.6l-0.1 1.3l-1.5 1.7l-0.7 1.7l0.5 0.4l-1.1 3.4l-1.3-0.7l0.6 0.5l-0.7 5l-1.6 1.8l2.2 0.6l0.6-0.5l2.8 0.3l2.5-0.7l2.8 0l4.4 2l0.7 0.8l-0.1 1.9l-0.9 2l0.1 3.2l-0.9 3.7l1.1 2l3.4 3.3l-0.1 0.5l1.4-0.1l0.8 0.7l4.2-1.4l1-0.9l2.9 0.6l3.2 2.1l1.5 0l2.1-1.9l1.1-0.3l0.5-3.3l1.6-1.3l1.8 0l0.2-0.6l2.2 0.2l4.6-3.3l1.7 0.9l-0.6 1.6l-1.7 0.3l1 1.3l-0.1 1.4l-1.2 1.6l1 2.2l1.2-0.1l0.7-2.1l-0.9-0.9l-0.1-2.1l3.4-1.2l-0.4-1.3l1-0.8l1 1.9l2 0l1.8 1.6l0.1 0.9l5.4-0.2l1.6 1.2l2.2 0.3l1.5-0.8l0-0.7l6.8-0.2l-2.3 0.8l0.9 1.3l2.2 0.2l2.1 1.4l0.5 2.2l1.4-0.1l2.9 1.7l1.7 1.8l0.1 1.5l1.1 0l2.6 2.3l3.3 0.6l0.3-0.5l2.2-0.2l3 0.7l3 1l2.9 2.4l0.5 1.1l1-0.1l2.2 6.4l1.5 0.4l0.1 1.9l-2.1 2.3l0.8 0.9l4.9 0.4l0.1 2.8l2.2-1.9l8.1 2.7l1.3 1.7l-0.4 1.5l3.2-0.8l5.4 1.4l4.1-0.1l4.2 2.3l3.5 3.1l2.1 0.8l2.4 0.1l1 0.9l1.4 5.2l-1.1 4.6l-5.3 5.7l-3.8 5.6l-0.7 0l-0.8 2l0.2 5.3l-1.1 6.1l-0.9 1.1l-0.4 3.7l-2.9 3.6l-0.4 2.9l-2.3 1.2l-0.6 1.6l-3.1 0l-4.3 1.1l-2 1.2l-3.1 0.8l-3.3 2.3l-2.3 2.7l-0.4 2.1l0.4 1.5l-1.1 4.2l-1.9 1.5l-3.1 4.9l-4.4 3.5l-1.2 2.6l-3.1 3.4l-3.1 1.5l-2-0.5l-1.6 0.3l-2.5-1.2l-1.9 0.1l-1.7-1.6l-0.2 1.5l3.5 2.4l-0.3 1.9l1.7 1.2l-0.1 1.3l-2.7 3.6l-4.1 1.5l-5.6 0.6l-3.1-0.3l0.6 1.6l-0.5 2.1l0.5 1.4l-1.7 1l-2.8 0.4l-2.7-1l-1.1 0.7l0.4 2.8l1.9 0.8l1.5-0.9l0.8 1.5l-2.5 0.8l-2.3 1.8l-1 4.2l-2.6 0l-2.2 1.5l-0.8 2l2.7 2.1l2.7 0.5l-1 2.5l-3.3 1.6l-1.8 3.3l-2.5 1.1l-1.1 1.3l0.8 2.8l1.9 1.7l-3.6-0.2l-3.9 1.7l-0.4 2.6l-1.2 0l-3.1-0.9l-6.7-3.5l-0.9-1.8l0.8-1.6l-1.4-1.8l-0.3-4.8l1.2-2.6l2.9-2.2l-4.2-0.8l2.6-2.4l1-4.7l3.1 1l1.4-5.7l-1.9-0.8l-0.8 3.5l-1.8-0.4l1.8-9.1l1.3-1.9l-1-5.9l1.2 0l4.8-13.1l-0.7-4.2l0.9-2.3l-0.4-3.4l1.6-3.4l2.3-17.3l-0.2-4.6l-0.6-3.9l-2.8-1.6l-0.2-1.1l-5.5-2.8l-7.1-4.8l-1.2-2.3l0.5-0.8l-9.8-17.6l-4.1-2.9l0.9-1.3l-1.3-2.6l0.8-2l2.2-1.7l1.5-2.1l-0.6-1.2l-1 1.3l-1.7-1.2l0.6-0.8l-0.5-2.5l1-0.4l1.5-3.6l-0.2-1.1l3.5-1.7l-0.4-0.9l1-0.2l-0.1-1.4l0.6-1l1.4-0.2l2.3-3.2l-1.1-0.6l0.6-1.6l-0.7-2.6l0.6-0.7l-0.4-2.4l-2.1-2.2l-0.6-1.5l0.7-0.8l-2.6-1.9l-1.2 0.2l-2.6 2.4l1.4 1.5l-2.5 0.9l-0.5-1.7l-0.3 0.5l-0.9-0.2l-0.6-1.1l-3.1-0.5l0 0.6l-1.9-1l-0.5-0.6l0.2-1.1l-2.8-1.6l-0.9-1.3l0.1 0.8l-0.5 0.7l-1.5-1.1l-0.4-0.5l0.4-1.7l-0.8-0.4l0.6-0.6l-5.4-5l0.3-0.5l0.7 0.3l-0.5-0.9l-0.9-0.2l-0.3 0.6l-1.6 0l-5.9-2.1l-1.7-0.1l-2.8-1.7l-3.1-2.9l-3.7-1.7l-5.2 1.6l-11.9-4.3l-3-2l-4.4-1.1l-1.2-1.2l-2.9-1.6l-1.4-1.8l-0.7-1.3l0.9-0.3l-0.3-0.8l0.7-1.7l-2.1-3.7l-6.6-6.7l-2.4-1.1l-0.5-0.7l0.4-1.7l-3-2l-0.7-2l-1.5-0.2l-2.9-2.8l-2.6-5.1l0-1.1l-2-1.1l-2.5-0.6l-0.5 1.1l0.8 3.5l3.9 3.9l0.3 0.9l0.5 0l0.6 1.8l3.2 3.1l2.5 5.1l0.1 1.4l1.4 0.1l2.1 2.5l-1.7 1.5l-0.8-1.7l-5.2-3.6l-0.3-3.5l-3.3-2.1l-0.3 0.3l-2.5-1.4l-1.6-1.6l1.4 0l1-1.1l0.1-1.2l-3.8-2.8l-3.3-5.7l-1.6-4l-1.8-1.6l-1.3-0.3l-0.3-0.8l-5.9-1.6l-0.3-1.5l-2.7-2.8l-2.3-3.9l0.1-0.6l-3.4-3.3l-0.4-2.2l-1.4-1.5l0.6-2.3l-0.1-2.4l-0.9-2.2l1.1-2.6l0.6-5l-0.5-3.7l-1.6-3.7l0.3-0.6l4 1l1.5 2.6l0.7-0.7l-1.4-4.6l-7.8-3.9l-5-1.2l-1.5-2.4l0.4-1.7l-3.6-1.2l-0.5-2.2l-3.3-2.1l-0.1-1.4l-4-1.9l-0.8-2.4l-3.5-2.3l-1.5-2.6l-7.1-0.3l-3.3-0.8l-5.7-2.9l-7.5-1.5l-3.9 0.3l-8.7-2.5l-3.1 0.6l0.5 1.9l-10.2 2.3l-0.4-1.6l1.2-2.8l3-0.8l-0.8-0.7l-3.5 1.5l-1.9 1.9l-4 2l2 1.3l-2.6 2l-5.8 2l-0.7 1.3l-4.3 1.4l-0.9 1.3l-3.2 1.2l-1.9-0.2l-7.8 2.6l-4.7 0.8l-0.5-0.5l8.7-3.6l3.5-0.3l7.9-4.4l0.5-2.1l1.4-1.6l-3.2 0.8l-0.9-0.5l-1.5 1l-1.8-1.4l-0.8 1l-1-1.4l-2.8 1.2l-1.7 0l-0.2-1.7l0.5-1l-1.8-1l-3.6 0.5l-4.3-1.9l0-1.6l-2.1-1.2l4.3-4.6l4.1 0.3l2.3-1.4l2 0.3l2.1-0.9l-0.5-1.3l-1.6-0.5l2.1-1l-4.7 0.6l-0.8 0.6l-2.2-0.6l-3.9 0.3l-4.1-0.7l-1.2-1.1l-3.5-1.6l10.1-2.5l2.3 0l-0.4 1.4l5.9-0.1l-2.3-1.7l-3.4-1.1l-4.6-2.6l-3.8-0.9l1.5-1.4l5-0.1l3.5-1.3l0.6-1.3l2.9-1.3l7.9-1.6l2.6 0.2l4.3-1.5l4.2 0.6l2 1.3l1.2-0.6l4.7 0.2l-0.2 0.6l4.3 0.5l2.8-0.3l13.3 1.5l3.7-0.4l19.7 3.5l5.8-2.1l4.2 0.4l8.7-2l1.9 1.2l2-0.6l0.7-1.4l1.9 0.3l4.7 2.5l3.7-1.9l0.4 2.2l3.4-0.5l1-0.8l3.4 0.1l10.7 2.2l6.6 0.3l3.7 1.4l-3.9 1.4l5 0.6l9.9-0.8l3 1.7l3-1.4l-2.9-1.2l1.8-1l5.6-0.4l5.1 2.2l3.1-0.2l4.9 1.2l8.3-0.4l-0.3-1.7l2.5-0.5l4.3 1l0 2.6l1.8-2.2l2.2 0.1l1.2-2.8l-6.2-2.9l0.2-3l3.3-2l3.7 0.4l2.8 1.2l3.8 3.2l-2.5 1.3z';

export const SPECTRAL_CARDS: SpectralCard[] = [
  {
    label: 'Spectra 01',
    name: 'Methane CH₄',
    body: 'Shortwave-infrared absorption bands pinpoint concentrated emission plumes down to facility scale.',
    color: '#D7291F',
    pattern: 'wave',
    ink: '#F5ECE1',
    modalityIndex: 0,
  },
  {
    label: 'Spectra 02',
    name: 'Particulate PM2.5',
    body: 'Respirable fine aerosol monitored continuously across urban airsheds and highway corridors.',
    color: '#E9A63C',
    pattern: 'chevron',
    ink: '#1A110C',
    modalityIndex: 1,
  },
  {
    label: 'Spectra 03',
    name: 'Boundary Shear',
    body: 'Wind speed and thermal gradient profiles govern whether plumes disperse or accumulate overnight.',
    color: '#74A85B',
    pattern: 'scale',
    ink: '#101C0E',
    modalityIndex: 2,
  },
  {
    label: 'Spectra 04',
    name: 'Nitrogen NO₂',
    body: 'Combustion tracer separating heavy freight, thermal generation, and seasonal crop burning.',
    color: '#E7907C',
    pattern: 'diamond',
    ink: '#22100C',
    modalityIndex: 0,
  },
  {
    label: 'Provenance',
    name: 'Zero Fake Reads',
    body: 'Every station marks whether readings come from live Open-Meteo/Supabase feeds or reference fallback.',
    color: '#2A1D19',
    pattern: 'dots',
    ink: '#F5ECE1',
    modalityIndex: 1,
  },
];

export const PIPELINE_STEPS: PipelineStep[] = [
  {
    icon: 'orbit',
    title: 'Orbital SWIR Pass',
    body: 'Shortwave backscatter flags methane enhancements across regional grid cells.',
    stat: '1.88 ppm baseline',
    tone: 0,
  },
  {
    icon: 'filter',
    title: 'Cloud & Albedo Mask',
    body: 'Thermal glint and dense cloud cover are filtered before computing anomaly ratios.',
    stat: 'QA ≥ 0.85',
    tone: 1,
  },
  {
    icon: 'sync',
    title: 'CPCB & Open-Meteo Sync',
    body: 'Forty Indian city profiles pull hourly PM2.5, PM10, NO₂, and ozone chemistry.',
    stat: '40 Indian cities',
    tone: 2,
  },
  {
    icon: 'wind',
    title: 'Advection Tracing',
    body: 'Boundary-layer wind vectors orient WebGL plumes and cross-wind exposure corridors.',
    stat: '10 m / 80 m wind',
    tone: 3,
  },
  {
    icon: 'model',
    title: 'Source Attribution',
    body: 'Deterministic spatial weighting scores agriculture, coal mining, landfills, and oil & gas.',
    stat: '8 emission classes',
    tone: 0,
  },
  {
    icon: 'dispatch',
    title: 'Verified Dispatch',
    body: 'Threshold alerts route to teams with explicit live vs. simulated provenance stamps.',
    stat: 'Live · Print PDF',
    tone: 1,
  },
];

export const TELEMETRY_MODALITIES: ModalitySpec[] = [
  {
    name: 'Methane CH₄',
    shortLabel: 'SWIR Plumes',
    color: '#D7291F',
    fillHex: '#9C221B',
    intensity: 5,
    notes: 'High-contrast methane enhancements across landfill, mining, and basin hotspots.',
    protocol: 'Band 2.3 µm · Anomaly > 1.95 ppm',
    route: '/map',
  },
  {
    name: 'Aerosol PM2.5',
    shortLabel: 'Surface AQI',
    color: '#E9A63C',
    fillHex: '#A6721D',
    intensity: 4,
    notes: 'City-by-city fine particulate index calibrated to CPCB health break-points.',
    protocol: 'Hourly Open-Meteo + Surface Feed',
    route: '/aqi',
  },
  {
    name: 'Boundary Wind',
    shortLabel: 'Met Vectors',
    color: '#5B9A68',
    fillHex: '#2F643E',
    intensity: 3,
    notes: 'Wind direction, humidity, and thermal stability driving dispersion forecasts.',
    protocol: 'Pearson R · 24h Diurnal Series',
    route: '/weather',
  },
];
