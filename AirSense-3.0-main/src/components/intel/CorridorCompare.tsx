import { useState } from 'react';
import { HoloPanel } from './HoloPanel';
import { searchCities, type IndiaCity } from '@/data/indiaCities';

export interface CompareRow {
  label: string;
  a: string | number;
  b: string | number;
  worseIsHigh?: boolean;
}

export function CorridorCompare({
  defaultA,
  defaultB,
  rowsFor,
}: {
  defaultA: IndiaCity;
  defaultB: IndiaCity;
  rowsFor: (a: IndiaCity, b: IndiaCity) => CompareRow[];
}) {
  const [a, setA] = useState<IndiaCity>(defaultA);
  const [b, setB] = useState<IndiaCity>(defaultB);
  const [qa, setQa] = useState('');
  const [qb, setQb] = useState('');

  const rows = rowsFor(a, b);

  const picker = (
    q: string,
    setQ: (v: string) => void,
    set: (c: IndiaCity) => void,
    side: string,
  ) => (
    <div className="cc-picker">
      <input
        className="cc-input"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Change city"
        aria-label={`Search city for ${side}`}
      />
      {q.length > 1 && (
        <ul className="cc-results">
          {searchCities(q)
            .slice(0, 5)
            .map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    set(c);
                    setQ('');
                  }}
                >
                  {c.name}
                  <small>{c.region}</small>
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  );

  return (
    <HoloPanel label="Corridor compare" title="City against city" status="live">
      <div className="cc-heads">
        <div className="cc-head">
          <strong>{a.name}</strong>
          <span className="t-label">{a.region}</span>
          {picker(qa, setQa, setA, 'A')}
        </div>
        <span className="cc-vs">vs</span>
        <div className="cc-head cc-head--b">
          <strong>{b.name}</strong>
          <span className="t-label">{b.region}</span>
          {picker(qb, setQb, setB, 'B')}
        </div>
      </div>

      <table className="cc-table">
        <tbody>
          {rows.map((r) => {
            const aNum = typeof r.a === 'number' ? r.a : null;
            const bNum = typeof r.b === 'number' ? r.b : null;
            const aWorse =
              aNum !== null && bNum !== null && r.worseIsHigh !== undefined
                ? r.worseIsHigh
                  ? aNum > bNum
                  : aNum < bNum
                : false;
            const bWorse =
              aNum !== null && bNum !== null && r.worseIsHigh !== undefined
                ? r.worseIsHigh
                  ? bNum > aNum
                  : bNum < aNum
                : false;
            return (
              <tr key={r.label}>
                <td className={`cc-val ${aWorse ? 'is-worse' : ''}`}>{r.a}</td>
                <th className="cc-label">{r.label}</th>
                <td className={`cc-val ${bWorse ? 'is-worse' : ''}`}>{r.b}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </HoloPanel>
  );
}
