import { useEffect, useRef } from 'react';
import { clamp, flowNoise, prefersReducedMotion } from '@/lib/motion';

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; }

interface WindFieldProps {
  className?: string;
  density?: number;
  accentRatio?: number;
  fadeOnScroll?: boolean;
}

export function WindField({
  className = '',
  density = 1,
  accentRatio = 0.14,
  fadeOnScroll = true,
}: WindFieldProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (prefersReducedMotion()) return;

    const styles = getComputedStyle(document.documentElement);
    const fg = styles.getPropertyValue('--ash-fg').trim()
      || styles.getPropertyValue('--color-text').trim()
      || '#141A24';
    const accent = styles.getPropertyValue('--ash-crimson').trim()
      || styles.getPropertyValue('--color-primary-text').trim()
      || '#B3322C';

    let w = 0, h = 0, dpr = 1;
    let particles: Particle[] = [];
    let raf = 0;
    let running = true;
    const t0 = performance.now();

    const seed = (p: Particle) => {
      p.x = Math.random() * w;
      p.y = Math.random() * h;
      p.vx = 0;
      p.vy = 0;
      p.life = 0;
      p.max = 140 + Math.random() * 260;
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = wrap.getBoundingClientRect();
      w = Math.max(0, Math.floor(rect.width));
      h = Math.max(0, Math.floor(rect.height));
      if (w < 24 || h < 24) return;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const base = window.innerWidth < 768 ? 160 : 420;
      const count = Math.round(base * density);
      particles = Array.from({ length: count }, () => {
        const p: Particle = { x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0 };
        seed(p);
        p.life = Math.random() * p.max;
        return p;
      });
      ctx.clearRect(0, 0, w, h);
    };

    const frame = (now: number) => {
      if (!running || w < 24 || h < 24) { raf = requestAnimationFrame(frame); return; }
      const t = now - t0;

      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.055)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const angle = flowNoise(p.x, p.y, t);
        p.vx = p.vx * 0.86 + Math.cos(angle) * 0.42;
        p.vy = p.vy * 0.86 + Math.sin(angle) * 0.30;

        const px = p.x, py = p.y;
        p.x += p.vx;
        p.y += p.vy;
        p.life += 1;

        const fade = clamp(1 - p.life / p.max, 0, 1);
        const isAccent = i % Math.round(1 / accentRatio) === 0;

        ctx.beginPath();
        ctx.strokeStyle = isAccent ? accent : fg;
        ctx.globalAlpha = fade * (isAccent ? 0.40 : 0.16);
        ctx.lineWidth = isAccent ? 1.1 : 0.7;
        ctx.moveTo(px, py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        if (p.life > p.max || p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) seed(p);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const onScroll = () => {
      if (!fadeOnScroll) return;
      const progress = clamp(window.scrollY / Math.max(window.innerHeight, 1), 0, 1);
      canvas.style.opacity = String(1 - progress);
    };

    const io = new IntersectionObserver(([e]) => { running = e.isIntersecting; }, { threshold: 0 });
    io.observe(canvas);

    const ro = new ResizeObserver(() => resize());
    ro.observe(wrap);

    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
    };
  }, [density, accentRatio, fadeOnScroll]);

  return (
    <div
      ref={wrapRef}
      className={className}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        contain: 'paint',
        pointerEvents: 'none',
      }}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
          pointerEvents: 'none',
          transition: 'opacity 300ms linear',
        }}
      />
    </div>
  );
}
