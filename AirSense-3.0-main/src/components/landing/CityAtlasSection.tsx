import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Search } from 'lucide-react';
import {
  INDIA_CITIES, REGION_LABEL, REGION_ORDER, CORRIDOR_LABEL,
  aqiBand, nationalSnapshot, type Region, type CityPoint,
} from '@/data/indiaCities';
import { Reveal } from '@/components/fx/Reveal';
import { SpotlightCard } from '@/components/fx/SpotlightCard';
import { CountUp } from '@/components/fx/CountUp';
import { SplitText } from '@/components/fx/SplitText';

type Filter = 'all' | Region;

interface CityAtlasSectionProps {
  liveAqi?: Record<string, number>;
}

export function CityAtlasSection({ liveAqi }: CityAtlasSectionProps = {}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const snap = useMemo(() => nationalSnapshot(), []);

  const cities = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INDIA_CITIES
      .filter((c) => (filter === 'all' ? true : c.region === filter))
      .filter((c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        CORRIDOR_LABEL[c.corridor].toLowerCase().includes(q)
      )
      .sort((a, b) => (liveAqi?.[b.id] ?? b.seedAqi) - (liveAqi?.[a.id] ?? a.seedAqi));
  }, [filter, query, liveAqi]);

  const visible = expanded ? cities : cities.slice(0, 24);

  return (
    <section className="ash-atlas fx-dotgrid" aria-labelledby="ash-atlas-h">
      <div className="ash-atlas-inner">

        <header className="ash-atlas-head">
          <div>
            <p className="ash-atlas-kicker">Monitoring network</p>
            <h2 id="ash-atlas-h" className="ash-atlas-h">
              <SplitText text="The whole subcontinent," by="word" stepMs={40} />
              <br />
              <span className="ash-atlas-em">
                <SplitText text="station by station." by="word" stepMs={40} startDelay={220} />
              </span>
            </h2>
          </div>

          <Reveal variant="right" delay={160}>
            <dl className="ash-atlas-stats">
              <div>
                <dt>Cities</dt>
                <dd><CountUp value={snap.cities} /></dd>
              </div>
              <div>
                <dt>States &amp; UTs</dt>
                <dd><CountUp value={snap.states} delay={90} /></dd>
              </div>
              <div>
                <dt>Corridors</dt>
                <dd><CountUp value={snap.corridors} delay={180} /></dd>
              </div>
              <div>
                <dt>Peak CH₄</dt>
                <dd><CountUp value={snap.peakCh4Ppm} decimals={2} delay={270} suffix=" ppm" /></dd>
              </div>
            </dl>
          </Reveal>
        </header>

        <Reveal delay={80}>
          <div className="ash-atlas-controls">
            <div className="ash-atlas-chips" role="tablist" aria-label="Filter by region">
              <button
                role="tab"
                aria-selected={filter === 'all'}
                className={`ash-chip ${filter === 'all' ? 'is-on' : ''}`}
                onClick={() => { setFilter('all'); setExpanded(false); }}
              >
                All regions
                <span className="ash-chip-n">{INDIA_CITIES.length}</span>
              </button>

              {REGION_ORDER.map((r) => {
                const n = INDIA_CITIES.filter((c) => c.region === r).length;
                return (
                  <button
                    key={r}
                    role="tab"
                    aria-selected={filter === r}
                    className={`ash-chip ${filter === r ? 'is-on' : ''}`}
                    onClick={() => { setFilter(r); setExpanded(false); }}
                  >
                    {REGION_LABEL[r]}
                    <span className="ash-chip-n">{n}</span>
                  </button>
                );
              })}
            </div>

            <label className="ash-atlas-search">
              <Search className="w-4 h-4" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setExpanded(true); }}
                placeholder="Search city, state or corridor"
                aria-label="Search monitoring stations"
              />
            </label>
          </div>
        </Reveal>

        {visible.length === 0 ? (
          <p className="ash-atlas-empty">No stations match “{query}”.</p>
        ) : (
          <div className="ash-atlas-grid">
            {visible.map((city, i) => (
              <CityTile key={city.id} city={city} aqi={liveAqi?.[city.id] ?? city.seedAqi} index={i} />
            ))}
          </div>
        )}

        {cities.length > 24 && (
          <div className="ash-atlas-more">
            <button className="ash-atlas-morebtn" onClick={() => setExpanded((v) => !v)}>
              {expanded ? 'Show fewer' : `Show all ${cities.length} stations`}
            </button>
          </div>
        )}
      </div>

      <style>{ATLAS_CSS}</style>
    </section>
  );
}

function CityTile({ city, aqi, index }: { city: CityPoint; aqi: number; index: number }) {
  const band = aqiBand(aqi);
  return (
    <Reveal delay={Math.min(index, 11) * 45}>
      <SpotlightCard tilt className="ash-tile">
        <Link to={`/map?city=${city.id}`} className="ash-tile-link">
          <div className="ash-tile-top">
            <div>
              <h3 className="ash-tile-name">{city.name}</h3>
              <p className="ash-tile-state">{city.state}</p>
            </div>
            <ArrowUpRight className="w-4 h-4 ash-tile-arrow" aria-hidden="true" />
          </div>

          <div className="ash-tile-metrics">
            <div>
              <span className="ash-tile-label">AQI</span>
              <span className="ash-tile-value" style={{ color: band.tone }}>{aqi}</span>
            </div>
            <div>
              <span className="ash-tile-label">CH₄</span>
              <span className="ash-tile-value">{(city.seedMethanePpb / 1000).toFixed(2)}<em> ppm</em></span>
            </div>
          </div>

          <div className="ash-tile-foot">
            <span className={`badge ${band.badge}`}>{band.label}</span>
            <span className="ash-tile-corridor">{CORRIDOR_LABEL[city.corridor]}</span>
          </div>

          <span className="ash-tile-coords">
            {city.lat.toFixed(2)}°N · {city.lon.toFixed(2)}°E
          </span>
        </Link>
      </SpotlightCard>
    </Reveal>
  );
}

const ATLAS_CSS = `
.ash-atlas{position:relative;z-index:2;background:var(--fx-bg);color:var(--fx-fg);border-top:1px solid var(--fx-rule);padding:clamp(72px,12vh,140px) clamp(16px,4vw,56px)}
.ash-atlas-inner{max-width:1240px;margin:0 auto}
.ash-atlas-head{display:flex;justify-content:space-between;align-items:flex-end;gap:40px;flex-wrap:wrap;margin-bottom:clamp(28px,5vh,52px)}
.ash-atlas-kicker{font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.6;margin:0 0 14px}
.ash-atlas-h{font-family:var(--font-display,Georgia,serif);font-weight:600;font-size:clamp(30px,4.4vw,56px);line-height:1.04;margin:0;letter-spacing:-.02em}
.ash-atlas-em{color:var(--fx-accent)}
.ash-atlas-stats{display:grid;grid-template-columns:repeat(4,auto);gap:clamp(18px,3vw,38px);margin:0}
.ash-atlas-stats dt{font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.55;margin-bottom:6px}
.ash-atlas-stats dd{margin:0;font-family:var(--font-mono,ui-monospace,monospace);font-size:clamp(20px,2.4vw,30px);font-weight:600;letter-spacing:-.03em}
.ash-atlas-controls{display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap;padding-bottom:22px;border-bottom:1px solid var(--fx-rule);margin-bottom:28px}
.ash-atlas-chips{display:flex;gap:8px;flex-wrap:wrap}
.ash-chip{display:inline-flex;align-items:center;gap:7px;padding:7px 14px;border:1px solid var(--fx-rule);border-radius:999px;background:transparent;color:inherit;font-size:13px;font-weight:500;cursor:pointer;transition:all 220ms cubic-bezier(.22,1,.36,1)}
.ash-chip:hover{border-color:var(--fx-accent);transform:translateY(-1px)}
.ash-chip.is-on{background:var(--fx-accent);border-color:var(--fx-accent);color:var(--fx-bg)}
.ash-chip-n{font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;opacity:.7}
.ash-atlas-search{display:flex;align-items:center;gap:9px;padding:8px 14px;border:1px solid var(--fx-rule);border-radius:999px;min-width:270px;transition:border-color 200ms ease}
.ash-atlas-search:focus-within{border-color:var(--fx-accent)}
.ash-atlas-search input{border:0;background:transparent;outline:none;color:inherit;font-size:14px;width:100%}
.ash-atlas-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(248px,1fr));gap:14px}
.ash-tile{border:1px solid var(--fx-rule);background:color-mix(in srgb,var(--fx-bg) 92%,var(--fx-fg));height:100%}
.ash-tile-link{display:flex;flex-direction:column;gap:16px;padding:18px;text-decoration:none;color:inherit;height:100%}
.ash-tile-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.ash-tile-name{font-family:var(--font-display,Georgia,serif);font-size:19px;font-weight:600;margin:0;letter-spacing:-.01em}
.ash-tile-state{font-size:12px;opacity:.6;margin:3px 0 0}
.ash-tile-arrow{opacity:0;transform:translate(-4px,4px);transition:all 280ms cubic-bezier(.22,1,.36,1);color:var(--fx-accent);flex:none}
.ash-tile:hover .ash-tile-arrow{opacity:1;transform:none}
.ash-tile-metrics{display:flex;gap:26px}
.ash-tile-label{display:block;font-size:9px;letter-spacing:.14em;text-transform:uppercase;opacity:.5;margin-bottom:3px}
.ash-tile-value{font-family:var(--font-mono,ui-monospace,monospace);font-size:21px;font-weight:600;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.ash-tile-value em{font-style:normal;font-size:11px;opacity:.55;margin-left:3px}
.ash-tile-foot{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:auto}
.ash-tile-corridor{font-size:10.5px;opacity:.55;letter-spacing:.02em}
.ash-tile-coords{font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;opacity:.42;letter-spacing:.04em}
.ash-atlas-empty{text-align:center;padding:60px 0;opacity:.6;font-size:15px}
.ash-atlas-more{display:flex;justify-content:center;margin-top:34px}
.ash-atlas-morebtn{padding:11px 26px;border:1px solid var(--fx-rule);border-radius:999px;background:transparent;color:inherit;font-size:13.5px;font-weight:500;cursor:pointer;transition:all 240ms cubic-bezier(.22,1,.36,1)}
.ash-atlas-morebtn:hover{border-color:var(--fx-accent);color:var(--fx-accent);transform:translateY(-2px)}
.badge{display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;font-size:10px;font-weight:700;letter-spacing:.03em}
.badge-green{background:rgba(46,125,50,.12);color:#2E7D32;border:1px solid rgba(46,125,50,.25)}
.badge-yellow{background:rgba(249,168,37,.14);color:#8A6100;border:1px solid rgba(249,168,37,.3)}
.badge-orange{background:rgba(239,108,0,.12);color:#C75A00;border:1px solid rgba(239,108,0,.28)}
.badge-red{background:rgba(198,40,40,.12);color:#C62828;border:1px solid rgba(198,40,40,.26)}
@media (max-width:860px){
  .ash-atlas-head{flex-direction:column;align-items:flex-start;gap:28px}
  .ash-atlas-stats{grid-template-columns:repeat(2,1fr);gap:20px 30px;width:100%}
  .ash-atlas-controls{flex-direction:column;align-items:stretch}
  .ash-atlas-search{min-width:0;width:100%}
  .ash-atlas-grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:11px}
}
`;
