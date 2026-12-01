import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

gsap.registerPlugin(ScrollTrigger);

const PIN_VH_MULTIPLE = 1.8;
const IMMERSE_OVERFILL = 1.04;
const ENTRY_DELAY = 0.15;
const CARD_START_SCALE_DESKTOP = 0.62;
const CARD_START_SCALE_MOBILE = 0.82;

export type HeroScrubProps = {
  frameCount?: number;
  frameUrl?: (index: number) => string;
  /** Optional procedural 2D canvas renderer called on scrub when no image sequence is provided. */
  renderProcedural?: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    progress: number,
  ) => void;
  titleTop: string;
  titleBottom: string;
  subtitle?: string;
  bgClassName?: string;
  accentHex?: string;
  defaultAspect?: number;
};

/**
 * Sticky scroll-scrubbed showcase adapted from hero-scrub.tsx:
 * frames a centered 16:9 canvas between two giant display titles that part
 * horizontally as the viewport scales to full-bleed immersion.
 */
export function HeroScrub({
  frameCount = 120,
  frameUrl,
  renderProcedural,
  titleTop,
  titleBottom,
  subtitle,
  bgClassName = 'bg-white text-[#0B162E]',
  accentHex = '#DCEBFA',
  defaultAspect = 16 / 9,
}: HeroScrubProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const lastDrawnRef = useRef<number>(-1);
  const bgRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleTopRef = useRef<HTMLHeadingElement>(null);
  const titleBottomRef = useRef<HTMLHeadingElement>(null);

  const [ready, setReady] = useState(!frameUrl);
  const [framesOk, setFramesOk] = useState(true);
  const [aspect, setAspect] = useState<number>(defaultAspect);
  const reduced = usePrefersReducedMotion();

  // Image-sequence loader (only runs when frameUrl is provided)
  useEffect(() => {
    if (!frameUrl || reduced) {
      setReady(true);
      return;
    }
    let cancelled = false;
    let errored = 0;
    const images: HTMLImageElement[] = new Array(frameCount);
    imagesRef.current = images;

    const onFirstReady = (img: HTMLImageElement) => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (canvas && img.naturalWidth && img.naturalHeight) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0);
        lastDrawnRef.current = 0;
        setAspect(img.naturalWidth / img.naturalHeight);
      }
      setReady(true);
    };

    const onErr = () => {
      errored++;
      if (!cancelled && errored >= 5) setFramesOk(false);
    };

    const loadOne = (i: number) => {
      const img = new window.Image();
      img.decoding = 'async';
      if (i < 4) {
        (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'high';
      }
      img.onerror = onErr;
      if (i === 0) img.onload = () => onFirstReady(img);
      img.src = frameUrl(i);
      images[i] = img;
    };

    const INITIAL = Math.min(20, frameCount);
    for (let i = 0; i < INITIAL; i++) loadOne(i);

    const BATCH = 20;
    let cursor = INITIAL;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const loadNext = () => {
      if (cancelled) return;
      const end = Math.min(frameCount, cursor + BATCH);
      for (let i = cursor; i < end; i++) loadOne(i);
      cursor = end;
      if (cursor < frameCount) timer = setTimeout(loadNext, 80);
    };
    timer = setTimeout(loadNext, 200);

    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled && !images[0]?.complete) setFramesOk(false);
    }, 4500);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.clearTimeout(fallbackTimer);
    };
  }, [reduced, frameCount, frameUrl]);

  // Procedural canvas initial paint
  useEffect(() => {
    if (frameUrl || !renderProcedural) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(960 * dpr);
    canvas.height = Math.round((960 / defaultAspect) * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) renderProcedural(ctx, canvas.width, canvas.height, 0);
  }, [frameUrl, renderProcedural, defaultAspect]);

  // Entry animation
  useEffect(() => {
    if (reduced) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay: ENTRY_DELAY });
      tl.from(bgRef.current, { opacity: 0, duration: 1.2, ease: 'power2.out' });
      tl.from(cardRef.current, { opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.25);
      tl.from(titleTopRef.current, { opacity: 0, y: 24, duration: 0.9, ease: 'expo.out' }, 0.35);
      tl.from(titleBottomRef.current, { opacity: 0, y: -24, duration: 0.9, ease: 'expo.out' }, 0.45);
    }, sectionRef);
    return () => ctx.revert();
  }, [reduced]);

  // Scroll-driven choreography
  useEffect(() => {
    if (reduced || !ready || !framesOk) return;
    const section = sectionRef.current;
    if (!section) return;

    const ctx = gsap.context(() => {
      const startScale = () =>
        window.innerWidth < 768 ? CARD_START_SCALE_MOBILE : CARD_START_SCALE_DESKTOP;

      const immerseScale = () => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const baseW = Math.min(vw * 0.96, vh * 0.72 * aspect);
        const baseH = Math.min(vh * 0.72, (vw * 0.96) / aspect);
        if (baseW <= 0 || baseH <= 0) return 1.5;
        return Math.max(vw / baseW, vh / baseH) * IMMERSE_OVERFILL;
      };

      const isLoaded = (i: number) => {
        const img = imagesRef.current[i];
        return !!img && img.complete && img.naturalWidth > 0;
      };

      const drawFrame = (index: number, mappedProgress: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx2 = canvas.getContext('2d');
        if (!ctx2) return;

        if (!frameUrl && renderProcedural) {
          renderProcedural(ctx2, canvas.width, canvas.height, mappedProgress);
          return;
        }

        let useIdx = index;
        if (!isLoaded(useIdx)) {
          let found = -1;
          for (let d = 1; d < frameCount; d++) {
            if (useIdx - d >= 0 && isLoaded(useIdx - d)) {
              found = useIdx - d;
              break;
            }
            if (useIdx + d < frameCount && isLoaded(useIdx + d)) {
              found = useIdx + d;
              break;
            }
          }
          if (found === -1) return;
          useIdx = found;
        }
        if (lastDrawnRef.current === useIdx) return;
        const img = imagesRef.current[useIdx];
        if (!img) return;
        ctx2.drawImage(img, 0, 0, canvas.width, canvas.height);
        lastDrawnRef.current = useIdx;
      };

      gsap.set(cardRef.current, { scale: startScale(), transformOrigin: '50% 50%' });

      const master = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.4,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = self.progress;
            const mapped = gsap.utils.clamp(0, 1, (p - 0.15) / 0.63);
            const frameIdx = Math.min(frameCount - 1, Math.floor(mapped * frameCount));
            drawFrame(frameIdx, mapped);
          },
        },
      });

      master.to(cardRef.current, { scale: 1, ease: 'power2.out', duration: 0.15 }, 0);
      master.to(
        titleTopRef.current,
        {
          x: () => (window.innerWidth < 768 ? '-70vw' : '-60vw'),
          letterSpacing: '0.02em',
          ease: 'power2.inOut',
          duration: 0.15,
        },
        0,
      );
      master.to(
        titleBottomRef.current,
        {
          x: () => (window.innerWidth < 768 ? '70vw' : '60vw'),
          letterSpacing: '0.02em',
          ease: 'power2.inOut',
          duration: 0.15,
        },
        0,
      );

      master.to(cardRef.current, { scale: immerseScale(), ease: 'power2.in', duration: 0.63 }, 0.15);
      master.to(titleTopRef.current, { opacity: 0, ease: 'power1.in', duration: 0.22 }, 0.15);
      master.to(titleBottomRef.current, { opacity: 0, ease: 'power1.in', duration: 0.22 }, 0.15);

      master.to(cardRef.current, { scale: startScale(), ease: 'power3.inOut', duration: 0.22 }, 0.78);
      master.to(
        titleTopRef.current,
        { x: 0, opacity: 1, letterSpacing: '-0.04em', ease: 'power2.inOut', duration: 0.22 },
        0.78,
      );
      master.to(
        titleBottomRef.current,
        { x: 0, opacity: 1, letterSpacing: '-0.04em', ease: 'power2.inOut', duration: 0.22 },
        0.78,
      );

      ScrollTrigger.refresh();
    }, sectionRef);

    return () => ctx.revert();
  }, [ready, framesOk, reduced, aspect, frameCount, frameUrl, renderProcedural]);

  const tallHeight = `${(PIN_VH_MULTIPLE + 1) * 100}vh`;

  return (
    <section
      ref={sectionRef}
      className={`relative w-full overflow-clip ${bgClassName}`}
      style={{ height: tallHeight }}
      aria-label="Scroll-scrubbed atmospheric showcase"
    >
      <div
        ref={stickyRef}
        className="sticky top-0 flex h-[100svh] w-full flex-col items-center justify-center overflow-hidden"
      >
        <div ref={bgRef} aria-hidden className="absolute inset-0 z-0" style={{ backgroundColor: accentHex }} />
        <div
          aria-hidden
          className="absolute inset-0 z-0"
          style={{
            background: 'radial-gradient(ellipse at 50% 35%, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0) 65%)',
          }}
        />

        <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-3 md:gap-4">
          <h2
            ref={titleTopRef}
            aria-hidden
            className="font-display font-black uppercase text-[#0B162E]"
            style={{
              fontSize: 'clamp(3.25rem, 11vw, 9.5rem)',
              lineHeight: 0.85,
              letterSpacing: '-0.04em',
            }}
          >
            {titleTop}
          </h2>

          <div
            ref={cardRef}
            className="relative overflow-hidden rounded-[12px] bg-[#EEF4FB] shadow-[0_24px_70px_rgba(11,22,46,0.18)] ring-1 ring-[#0B162E]/15 will-change-transform md:rounded-[16px]"
            style={{
              width: `min(96vw, calc(72svh * ${aspect}))`,
              height: `min(72svh, 96vw / ${aspect})`,
              aspectRatio: aspect,
            }}
          >
            {framesOk && (
              <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full object-cover" />
            )}
            {subtitle && (
              <div className="pointer-events-none absolute bottom-4 left-5 z-30 font-mono text-[11px] uppercase tracking-[0.2em] text-[#0B162E]/80 bg-white/80 backdrop-blur-sm px-2.5 py-1 rounded-md">
                {subtitle}
              </div>
            )}
          </div>

          <h2
            ref={titleBottomRef}
            aria-hidden
            className="font-display font-black uppercase text-[#0B162E]"
            style={{
              fontSize: 'clamp(3.25rem, 11vw, 9.5rem)',
              lineHeight: 0.85,
              letterSpacing: '-0.04em',
            }}
          >
            {titleBottom}
          </h2>
        </div>
      </div>
    </section>
  );
}
