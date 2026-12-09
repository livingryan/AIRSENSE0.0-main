import { useEffect, useRef } from 'react';

interface SignalRadarProps {
  intensity?: number;
  alertCount?: number;
  label?: string;
}

export function SignalRadar({ intensity = 0.6, alertCount = 0, label = 'Signal field' }: SignalRadarProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = ref.current;
    if (!wrap || !canvas) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    let raf = 0;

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

      const cx = w / 2;
      const cy = h / 2;
      const t = reduceMotion ? 0 : frame / 60;

      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(179,50,44,0.28)';
      ctx.lineWidth = 1;

      for (let r = 34; r < Math.min(w, h); r += 36) {
        ctx.beginPath();
        ctx.arc(cx, cy, r + Math.sin(t + r) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(20,26,36,0.18)';
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w);
        ctx.stroke();
      }

      const sweep = t % (Math.PI * 2);
      const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.6);
      grd.addColorStop(0, `rgba(179,50,44,${0.14 + intensity * 0.1})`);
      grd.addColorStop(1, 'rgba(179,50,44,0)');

      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, Math.max(w, h), sweep - 0.22, sweep + 0.22);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 9 + alertCount; i += 1) {
        const a = i * 1.618 + t * 0.25;
        const r = 36 + ((i * 31) % Math.max(80, Math.min(w, h) * 0.42));
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        ctx.fillStyle = i < alertCount ? 'rgba(179,50,44,0.95)' : 'rgba(20,26,36,0.42)';
        ctx.beginPath();
        ctx.arc(x, y, i < alertCount ? 3.2 : 2, 0, Math.PI * 2);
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
  }, [intensity, alertCount]);

  return (
    <div ref={wrapRef} className="signal-radar fill">
      <canvas ref={ref} aria-label={label} />
    </div>
  );
}
