import { useRef, type CSSProperties } from 'react';
import { useScrollScene } from '@/hooks/useScrollScene';
import { WindField } from '@/components/fx';

interface Stage {
  id: string;
  kicker: string;
  title: string;
  body: string;
}

const STAGES: Stage[] = [
  {
    id: 's1',
    kicker: 'Observation',
    title: 'Air is a signal.',
    body: 'Methane, particulates, wind and temperature arrive as one continuous stream from across India.',
  },
  {
    id: 's2',
    kicker: 'Dispersion',
    title: 'Wind carries the plume.',
    body: 'Direction and speed decide where emissions settle. AirSense renders that flow, not just a dot on a map.',
  },
  {
    id: 's3',
    kicker: 'Resolution',
    title: 'Source, not just severity.',
    body: 'Ratios and signatures separate traffic from stubble from landfill, city by city.',
  },
  {
    id: 's4',
    kicker: 'Foresight',
    title: 'Seven days ahead.',
    body: 'Trend, rhythm and ventilation project the risk window before the air turns.',
  },
];

export function AtmosphericScrollScene() {
  const ref = useRef<HTMLElement>(null);
  useScrollScene(ref);

  return (
    <section ref={ref} className="scene" aria-label="How AirSense reads the air">
      <div className="scene-pin">
        <div className="scene-field" aria-hidden="true">
          <WindField density={0.5} accentRatio={0.14} fadeOnScroll={false} />
        </div>

        <div className="scene-progress" aria-hidden="true">
          {STAGES.map((_, i) => (
            <span
              key={i}
              className="scene-dot"
              style={{ '--i': i } as CSSProperties}
            />
          ))}
        </div>

        <div className="scene-stages">
          {STAGES.map((s, i) => (
            <article
              key={s.id}
              className="scene-stage"
              style={{ '--i': i } as CSSProperties}
            >
              <span className="scene-kicker t-label">{s.kicker}</span>
              <h2 className="scene-title">{s.title}</h2>
              <p className="scene-body">{s.body}</p>
            </article>
          ))}
        </div>

        <div className="scene-rail font-mono" aria-hidden="true">
          <span className="scene-rail-fill" />
        </div>
      </div>
    </section>
  );
}
