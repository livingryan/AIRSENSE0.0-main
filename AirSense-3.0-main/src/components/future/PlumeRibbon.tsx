import { useEffect, useRef } from 'react';

interface PlumeRibbonProps {
  intensity?: number;
  className?: string;
}

export function PlumeRibbon({ intensity = 0.6, className = '' }: PlumeRibbonProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = ref.current;
    if (!wrap || !canvas) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let frame = 0;

    const draw = () => {
      cancelAnimationFrame(raf);
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(0, Math.floor(rect.width));
      const h = Math.max(0, Math.floor(rect.height));
      if (w < 24 || h < 24) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.floor(w * dpr);
      const ph = Math.floor(h * dpr);
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const t = reduceMotion ? 0 : frame * 0.018;

      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';

      for (let band = 0; band < 4; band += 1) {
        ctx.beginPath();
        const yBase = h * (0.28 + band * 0.14);
        for (let x = -40; x <= w + 40; x += 12) {
          const y =
            yBase +
            Math.sin(x * 0.011 + t + band) * 28 * intensity +
            Math.sin(x * 0.031 - t * 0.7) * 9;
          if (x === -40) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = band === 1 ? 'rgba(179,50,44,0.34)' : 'rgba(20,26,36,0.13)';
        ctx.lineWidth = band === 1 ? 2.2 : 1.1;
        ctx.stroke();
      }

      frame += 1;
      if (!reduceMotion) raf = requestAnimationFrame(draw);
    };

    draw();

    const ro = new ResizeObserver(draw);
    ro.observe(wrap);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [intensity]);

  return (
    <div ref={wrapRef} className={`plume-ribbon ${className}`} aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
