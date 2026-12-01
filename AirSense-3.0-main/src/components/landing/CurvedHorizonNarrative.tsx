import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

const MANIFESTO_LINES = [
  'Forty Indian cities.',
  'Hourly telemetry.',
  'Zero guesswork.',
];

const NARRATIVE_STEPS = [
  { code: '01', tag: 'OBSERVE', title: 'Hourly Open-Meteo & CSV ingestion' },
  { code: '02', tag: 'UNDERSTAND', title: 'Pollutant & weather correlation' },
  { code: '03', tag: 'PREDICT', title: '72-hour severity windows' },
  { code: '04', tag: 'ACT', title: 'Maps, alerts & PDF briefs' },
];

/**
 * Scroll-flexing `#0B1222` curved horizon overlapping `#050B18` with a
 * subtle 1px `#38BDF8` atmospheric rim and masked line-by-line rise.
 */
export function CurvedHorizonNarrative() {
  const reduced = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(reduced ? 1 : 0.15);

  useEffect(() => {
    if (reduced) {
      setProgress(1);
      return;
    }

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const t = Math.max(0, Math.min(1, (vh - rect.top) / (vh * 0.85)));
      setProgress(t);
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reduced]);

  const bulge = reduced ? 10 : Math.round((1 - progress) * 86);
  const fillPath = `M0,${bulge} C25,${(bulge * 0.15).toFixed(1)} 75,${(bulge * 0.15).toFixed(1)} 100,${bulge} L100,101 L0,101 Z`;
  const rimPath = `M0,${bulge} C25,${(bulge * 0.15).toFixed(1)} 75,${(bulge * 0.15).toFixed(1)} 100,${bulge}`;

  return (
    <section
      id="how"
      ref={sectionRef}
      className="relative bg-[#0B1222] text-[#F8FAFC] pt-24 pb-20 overflow-hidden"
    >
      <div aria-hidden="true" className="pointer-events-none absolute top-0 inset-x-0 h-20 bg-[#050B18]">
        <svg className="w-full h-full block" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d={fillPath} fill="#0B1222" />
          <path
            d={rimPath}
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.42"
            strokeWidth="0.9"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-4">
        <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#38BDF8] mb-5">
          Pipeline
        </p>

        <h2 className="font-display text-[30px] sm:text-[48px] lg:text-[60px] font-bold tracking-tight uppercase leading-[1.02] text-[#F8FAFC] mb-14">
          {MANIFESTO_LINES.map((line, i) => {
            const lineReveal = reduced
              ? 1
              : Math.max(0, Math.min(1, progress * 1.45 - i * 0.1));
            const ty = reduced ? 0 : Math.round((1 - lineReveal) * 105);
            return (
              <span key={line} className="block overflow-hidden pb-1">
                <span
                  className={`block transition-transform duration-150 ${i === 0 ? 'md:pl-[28%] text-[#BAE6FD]' : ''}`}
                  style={{ transform: `translateY(${ty}%)` }}
                >
                  {line}
                </span>
              </span>
            );
          })}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {NARRATIVE_STEPS.map((step, idx) => {
            const stepReveal = reduced
              ? 1
              : Math.max(0.25, Math.min(1, progress * 1.35 - idx * 0.14));
            const translateY = reduced ? 0 : Math.round((1 - stepReveal) * 18);
            return (
              <article
                key={step.code}
                className="p-5 rounded-xl bg-[#0F182B]/90 border border-slate-800 hover:border-sky-400/40 transition-[border-color,transform,opacity] duration-300"
                style={{
                  opacity: stepReveal,
                  transform: `translateY(${translateY}px)`,
                }}
              >
                <span className="font-mono text-[11px] tracking-[0.2em] text-[#38BDF8]">
                  {step.code} · {step.tag}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-[#F8FAFC] leading-snug">
                  {step.title}
                </h3>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
