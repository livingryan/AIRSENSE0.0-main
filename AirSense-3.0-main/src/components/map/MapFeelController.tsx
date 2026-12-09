import { useEffect } from 'react';
import { useMap } from 'react-leaflet';

interface Props {
  wheelPx?: number;
  snap?: number;
  delta?: number;
  minZoom?: number;
  maxZoom?: number;
}

export function MapFeelController({
  wheelPx = 140,
  snap = 0.25,
  delta = 0.5,
  minZoom,
  maxZoom,
}: Props) {
  const map = useMap();

  useEffect(() => {
    map.options.wheelPxPerZoomLevel = wheelPx;
    map.options.zoomSnap = snap;
    map.options.zoomDelta = delta;
    if (typeof minZoom === 'number') map.setMinZoom(minZoom);
    if (typeof maxZoom === 'number') map.setMaxZoom(maxZoom);
  }, [map, wheelPx, snap, delta, minZoom, maxZoom]);

  return null;
}
