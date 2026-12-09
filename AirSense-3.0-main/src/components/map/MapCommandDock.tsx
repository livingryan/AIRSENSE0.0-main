import { useState } from 'react';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { AirSenseLogo } from '@/components/brand/AirSenseLogo';

export interface LayerToggle {
  key: string;
  label: string;
  active: boolean;
  count?: number;
}

interface Props {
  layers: LayerToggle[];
  onToggle: (key: string) => void;
  basemap: 'street' | 'satellite' | 'minimal';
  onBasemap: (b: 'street' | 'satellite' | 'minimal') => void;
  onSearch?: () => void;
  onLocate?: () => void;
  onFocus?: () => void;
  focusMode?: boolean;
}

export function MapCommandDock({
  layers,
  onToggle,
  basemap,
  onBasemap,
  onSearch,
  onLocate,
  onFocus,
  focusMode = false,
}: Props) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(!isMobile);

  return (
    <div className={`mdock ${open ? 'is-open' : ''} ${isMobile ? 'is-mobile' : ''}`}>
      <div className="mdock-bar">
        {(isMobile || focusMode) && (
          <AirSenseLogo variant="mark" size={28} to="/" ariaLabel="AirSense home" className="px-1" />
        )}
        <button
          type="button"
          className="mdock-btn mdock-toggle"
          aria-expanded={open}
          aria-label={open ? 'Collapse map controls' : 'Expand map controls'}
          onClick={() => setOpen((o) => !o)}
        >
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </svg>
          <span className="mdock-btn-label">Layers</span>
        </button>

        {onSearch && (
          <button type="button" className="mdock-btn" onClick={onSearch} aria-label="Search stations">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
              <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        )}

        {onLocate && (
          <button type="button" className="mdock-btn" onClick={onLocate} aria-label="Centre on my location">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <circle cx="10" cy="10" r="3" fill="currentColor" />
              <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="1.3" fill="none" />
              <path d="M10 1v2.5M10 16.5V19M1 10h2.5M16.5 10H19" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          </button>
        )}

        {!isMobile && onFocus && (
          <button
            type="button"
            className="mdock-btn"
            onClick={onFocus}
            aria-pressed={focusMode}
            aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
          >
            <span className="mdock-btn-label">{focusMode ? 'Exit focus' : 'Focus'}</span>
          </button>
        )}
      </div>

      {open && (
        <div className="mdock-body">
          <div className="mdock-group">
            <span className="t-label">Layers</span>
            <div className="mdock-chips">
              {layers.map((l) => (
                <button
                  key={l.key}
                  type="button"
                  className={`mdock-chip ${l.active ? 'is-on' : ''}`}
                  aria-pressed={l.active}
                  onClick={() => onToggle(l.key)}
                >
                  {l.label}
                  {typeof l.count === 'number' && <small>{l.count}</small>}
                </button>
              ))}
            </div>
          </div>

          <div className="mdock-group">
            <span className="t-label">Basemap</span>
            <div className="mdock-seg" role="radiogroup" aria-label="Basemap style">
              {(['minimal', 'street', 'satellite'] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  role="radio"
                  aria-checked={basemap === b}
                  className={`mdock-seg-btn ${basemap === b ? 'is-on' : ''}`}
                  onClick={() => onBasemap(b)}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
