import { useEffect, useRef } from 'react';

interface DataFieldBackdropProps {
  className?: string;
  density?: number;
}

export function DataFieldBackdrop({ className = '', density = 1 }: DataFieldBackdropProps) {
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

      const step = Math.max(28, 42 / density);
      const t = reduceMotion ? 0 : frame * 0.012;

      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(20,26,36,0.055)';
      ctx.lineWidth = 1;

      for (let x = -step; x < w + step; x += step) {
        ctx.beginPath();
        for (let y = -step; y < h + step; y += 8) {
          const drift = Math.sin(y * 0.012 + t + x * 0.03) * 8;
          if (y === -step) ctx.moveTo(x + drift, y);
          else ctx.lineTo(x + drift, y);
        }
        ctx.stroke();
      }

      for (let y = 0; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y + Math.sin(t + y) * 2);
        ctx.lineTo(w, y + Math.cos(t + y) * 2);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(179,50,44,0.22)';
      const nodes = Math.floor((w * h) / 52000 * density);
      for (let i = 0; i < nodes; i += 1) {
        const x = (Math.sin(i * 999 + t) * 0.5 + 0.5) * w;
        const y = (Math.cos(i * 433 + t * 0.7) * 0.5 + 0.5) * h;
        ctx.beginPath();
        ctx.arc(x, y, 1.4, 0, Math.PI * 2);
        ctx.fill();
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
  }, [density]);

  return (
    <div ref={wrapRef} className={`data-field ${className}`} aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
