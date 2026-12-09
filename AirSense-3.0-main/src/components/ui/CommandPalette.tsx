import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, LayoutDashboard, Wind, Activity, FileText, Bell, Upload, Settings } from 'lucide-react';
import { searchCities, aqiBand, CORRIDOR_LABEL } from '@/data/indiaCities';

interface PageItem { id: string; label: string; to: string; icon: typeof MapPin; }

const PAGES: PageItem[] = [
  { id: 'p-dash',   label: 'Dashboard',    to: '/dashboard',   icon: LayoutDashboard },
  { id: 'p-map',    label: 'Live map',     to: '/map',         icon: MapPin },
  { id: 'p-aqi',    label: 'Air quality',  to: '/aqi',             icon: Activity },
  { id: 'p-wx',     label: 'Weather',      to: '/weather',         icon: Wind },
  { id: 'p-src',    label: 'Sources',      to: '/source-analysis', icon: Activity },
  { id: 'p-pred',   label: 'Predictions',  to: '/predictions',     icon: Activity },
  { id: 'p-alerts', label: 'Alerts',       to: '/alerts',          icon: Bell },
  { id: 'p-upload', label: 'Upload data',  to: '/data-upload',     icon: Upload },
  { id: 'p-report', label: 'Reports',      to: '/reports',     icon: FileText },
  { id: 'p-set',    label: 'Settings',     to: '/settings',    icon: Settings },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  const cities = useMemo(() => searchCities(query, 7), [query]);
  const pages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PAGES.slice(0, 4);
    return PAGES.filter((p) => p.label.toLowerCase().includes(q)).slice(0, 5);
  }, [query]);

  const flat = useMemo(
    () => [
      ...cities.map((c) => ({ kind: 'city' as const, id: c.id, to: `/map?city=${c.id}`, city: c })),
      ...pages.map((p) => ({ kind: 'page' as const, id: p.id, to: p.to, page: p })),
    ],
    [cities, pages]
  );

  const close = useCallback(() => { setOpen(false); setQuery(''); setActive(0); }, []);

  const go = useCallback((to: string) => { navigate(to); close(); }, [navigate, close]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if (!open) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % Math.max(flat.length, 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + flat.length) % Math.max(flat.length, 1)); }
      if (e.key === 'Enter' && flat[active]) { e.preventDefault(); go(flat[active].to); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, flat, active, go, close]);

  useEffect(() => {
    if (open) {
      setActive(0);
      const t = setTimeout(() => inputRef.current?.focus(), 40);
      document.body.style.overflow = 'hidden';
      return () => { clearTimeout(t); document.body.style.overflow = ''; };
    }
    document.body.style.overflow = '';
  }, [open]);

  if (!open) return null;

  return (
    <>
      <div className="fx-cmdk-backdrop" onClick={close} aria-hidden="true" />
      <div className="fx-cmdk-panel" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="cmdk-input">
          <Search className="w-4 h-4" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            placeholder="Search 96 stations, corridors or pages…"
            aria-label="Search"
          />
          <kbd className="fx-kbd">ESC</kbd>
        </div>

        <div className="cmdk-list fx-scroll">
          {cities.length > 0 && <p className="cmdk-group">Stations</p>}
          {cities.map((c, i) => {
            const band = aqiBand(c.seedAqi);
            return (
              <div
                key={c.id}
                className="fx-cmdk-row"
                data-active={active === i}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(`/map?city=${c.id}`)}
              >
                <MapPin className="w-4 h-4 cmdk-ico" aria-hidden="true" />
                <div className="cmdk-main">
                  <span className="cmdk-title">{c.name}</span>
                  <span className="cmdk-sub">{c.state} · {CORRIDOR_LABEL[c.corridor]}</span>
                </div>
                <span className="cmdk-aqi" style={{ color: band.tone }}>{c.seedAqi}</span>
              </div>
            );
          })}

          {pages.length > 0 && <p className="cmdk-group">Pages</p>}
          {pages.map((p, i) => {
            const idx = cities.length + i;
            const Icon = p.icon;
            return (
              <div
                key={p.id}
                className="fx-cmdk-row"
                data-active={active === idx}
                onMouseEnter={() => setActive(idx)}
                onClick={() => go(p.to)}
              >
                <Icon className="w-4 h-4 cmdk-ico" aria-hidden="true" />
                <div className="cmdk-main"><span className="cmdk-title">{p.label}</span></div>
                <span className="cmdk-go">↵</span>
              </div>
            );
          })}

          {flat.length === 0 && <p className="cmdk-empty">Nothing found for “{query}”.</p>}
        </div>

        <footer className="cmdk-foot">
          <span><kbd className="fx-kbd">↑</kbd><kbd className="fx-kbd">↓</kbd> navigate</span>
          <span><kbd className="fx-kbd">↵</kbd> open</span>
          <span><kbd className="fx-kbd">⌘K</kbd> toggle</span>
        </footer>
      </div>

      <style>{`
.cmdk-input{display:flex;align-items:center;gap:11px;padding:16px 18px;border-bottom:1px solid var(--fx-rule)}
.cmdk-input input{flex:1;border:0;background:transparent;outline:none;color:inherit;font-size:15px}
.cmdk-list{max-height:56vh;overflow-y:auto;padding:8px 0}
.cmdk-group{font-size:10px;letter-spacing:.14em;text-transform:uppercase;opacity:.45;padding:10px 18px 6px;margin:0}
.cmdk-ico{opacity:.55;flex:none}
.cmdk-main{display:flex;flex-direction:column;flex:1;min-width:0}
.cmdk-title{font-size:14px;font-weight:500}
.cmdk-sub{font-size:11.5px;opacity:.55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cmdk-aqi{font-family:var(--font-mono,ui-monospace,monospace);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}
.cmdk-go{font-size:12px;opacity:.35}
.cmdk-empty{text-align:center;padding:38px 18px;opacity:.55;font-size:14px;margin:0}
.cmdk-foot{display:flex;gap:18px;padding:10px 18px;border-top:1px solid var(--fx-rule);font-size:11px;opacity:.6}
.cmdk-foot span{display:inline-flex;align-items:center;gap:5px}
      `}</style>
    </>
  );
}
