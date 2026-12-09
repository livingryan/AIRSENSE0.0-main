import type { ReactNode } from 'react';

interface Props {
  map: ReactNode;
  dock?: ReactNode;
  legend?: ReactNode;
  sheet?: ReactNode;
  statusLine?: string;
  basemap?: 'street' | 'satellite' | 'minimal';
}

export function AtmosphericMapShell({
  map,
  dock,
  legend,
  sheet,
  statusLine,
  basemap = 'street',
}: Props) {
  return (
    <div className="mapshell">
      <div className="mapshell-canvas" data-basemap={basemap}>
        {map}
      </div>
      <div className="mapshell-vignette" aria-hidden="true" />
      {dock && <div className="mapshell-dock">{dock}</div>}
      {legend && <div className="mapshell-legend">{legend}</div>}
      {statusLine && <div className="mapshell-status font-mono">{statusLine}</div>}
      {sheet}
    </div>
  );
}
