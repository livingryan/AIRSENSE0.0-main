import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import type { LeafletMouseEvent } from 'leaflet';
import { useRafLoop } from '@/hooks/useRafLoop';
import { useReducedMotion } from '@/hooks/useMediaQuery';

export interface CanvasPoint {
  id: string;
  lat: number;
  lon: number;
  value: number;
  kind: 'methane' | 'aqi' | 'fire';
  severity: number;
}

interface Props {
  points: CanvasPoint[];
  windDirDeg?: number;
  windSpeedKmh?: number;
  showWind?: boolean;
  onPick?: (id: string) => void;
}

const TONE: Record<CanvasPoint['kind'], string> = {
  methane: '#B3322C',
  aqi: '#2F4858',
  fire: '#C75A00',
};

export function aggregateCanvasPoints(
  points: CanvasPoint[],
  project: (lat: number, lon: number) => { x: number; y: number },
  cellSize = 42,
): CanvasPoint[] {
  const cells = new Map<
    string,
    {
      points: CanvasPoint[];
      x: number;
      y: number;
    }
  >();

  for (const point of points) {
    const projected = project(point.lat, point.lon);
    const cellX = Math.floor(projected.x / cellSize);
    const cellY = Math.floor(projected.y / cellSize);
    const key = `${point.kind}:${cellX}:${cellY}`;
    const existing = cells.get(key);

    if (existing) {
      existing.points.push(point);
    } else {
      cells.set(key, {
        points: [point],
        x: projected.x,
        y: projected.y,
      });
    }
  }

  return [...cells.entries()].map(([key, cell]) => {
    const count = cell.points.length;
    const lat = cell.points.reduce((sum, p) => sum + p.lat, 0) / count;
    const lon = cell.points.reduce((sum, p) => sum + p.lon, 0) / count;
    const max = cell.points.reduce(
      (best, p) => (p.severity > best.severity ? p : best),
      cell.points[0],
    );

    return {
      id: count === 1 ? max.id : `cluster:${key}:${count}`,
      lat,
      lon,
      value: Math.max(...cell.points.map((p) => p.value)),
      kind: max.kind,
      severity: Math.max(...cell.points.map((p) => p.severity)),
    };
  });
}

export function MapCanvasLayer({
  points,
  windDirDeg = 0,
  windSpeedKmh = 0,
  showWind = true,
  onPick,
}: Props) {
  const map = useMap();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = useReducedMotion();
  const phase = useRef(0);
  const [zoomLevel, setZoomLevel] = useState(() => map.getZoom());

  useEffect(() => {
    const onZoom = () => setZoomLevel(map.getZoom());
    map.on('zoomend', onZoom);
    return () => {
      map.off('zoomend', onZoom);
    };
  }, [map]);

  const renderedPoints = useMemo(() => {
    if (zoomLevel >= 6) return points;
    return aggregateCanvasPoints(points, (lat, lon) => map.latLngToLayerPoint([lat, lon]));
  }, [points, zoomLevel, map]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = map.getSize();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(size.x * dpr) || canvas.height !== Math.round(size.y * dpr)) {
      canvas.width = Math.round(size.x * dpr);
      canvas.height = Math.round(size.y * dpr);
      canvas.style.width = `${size.x}px`;
      canvas.style.height = `${size.y}px`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.x, size.y);

    const zoom = map.getZoom();
    const t = phase.current;

    // Wind streaks, drawn first so markers sit above.
    if (showWind && windSpeedKmh > 2) {
      const rad = ((windDirDeg + 180) % 360) * (Math.PI / 180);
      const dx = Math.sin(rad);
      const dy = -Math.cos(rad);
      const step = 58;
      ctx.strokeStyle = 'rgba(20,26,36,0.12)';
      ctx.lineWidth = 1;
      ctx.lineCap = 'round';
      for (let gx = -step; gx < size.x + step; gx += step) {
        for (let gy = -step; gy < size.y + step; gy += step) {
          const drift = reduced ? 0 : (t * windSpeedKmh * 0.012) % step;
          const x = gx + dx * drift;
          const y = gy + dy * drift;
          const len = 10 + Math.min(18, windSpeedKmh * 0.5);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + dx * len, y + dy * len);
          ctx.stroke();
        }
      }
    }

    const bounds = map.getBounds().pad(0.15);

    for (const p of renderedPoints) {
      if (!bounds.contains([p.lat, p.lon])) continue;
      const pt = map.latLngToContainerPoint([p.lat, p.lon]);
      const isCluster = p.id.startsWith('cluster:');
      const base = (isCluster ? 5 : 3) + Math.min(9, p.severity * 7) + Math.max(0, zoom - 5) * 0.45;
      const tone = TONE[p.kind];

      // Plume halo for severe points
      if (p.severity > 0.55) {
        const pulse = reduced ? 0.5 : 0.5 + Math.sin(t * 0.0022 + p.lat * 7) * 0.5;
        const haloR = base * (2.4 + pulse * 1.5);
        const g = ctx.createRadialGradient(pt.x, pt.y, base * 0.6, pt.x, pt.y, haloR);
        g.addColorStop(0, `${tone}38`);
        g.addColorStop(1, `${tone}00`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, haloR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = tone;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, base, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = 'rgba(242,239,233,0.85)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }, [map, renderedPoints, windDirDeg, windSpeedKmh, showWind, reduced]);

  useRafLoop((dt) => {
    phase.current += dt;
    draw();
  }, !reduced);

  useEffect(() => {
    draw();
    map.on('move zoom resize viewreset', draw);
    return () => {
      map.off('move zoom resize viewreset', draw);
    };
  }, [map, draw]);

  useEffect(() => {
    if (!onPick) return;

    const handleMapClick = (event: LeafletMouseEvent) => {
      const clickPoint = map.latLngToContainerPoint(event.latlng);
      const bounds = map.getBounds().pad(0.1);
      let nearest: { point: CanvasPoint; distance: number } | null = null;

      for (const point of renderedPoints) {
        if (!bounds.contains([point.lat, point.lon])) continue;
        const screenPoint = map.latLngToContainerPoint([point.lat, point.lon]);
        const distance = Math.hypot(
          screenPoint.x - clickPoint.x,
          screenPoint.y - clickPoint.y,
        );

        if (distance <= 20 && (!nearest || distance < nearest.distance)) {
          nearest = { point, distance };
        }
      }

      if (!nearest) return;
      if (nearest.point.id.startsWith('cluster:')) {
        map.flyTo([nearest.point.lat, nearest.point.lon], Math.min(map.getZoom() + 2, 10));
        return;
      }
      onPick(nearest.point.id);
    };

    map.on('click', handleMapClick);
    return () => {
      map.off('click', handleMapClick);
    };
  }, [map, renderedPoints, onPick]);

  return (
    <canvas
      ref={canvasRef}
      className="map-canvas-layer"
      style={{ pointerEvents: 'none' }}
      aria-hidden="true"
    />
  );
}
