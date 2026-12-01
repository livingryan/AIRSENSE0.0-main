import { motion, useInView } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useRef, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

/* ---------------- WordsPullUp ---------------- */
interface WordsPullUpProps {
  text: string;
  className?: string;
  showAsterisk?: boolean;
  style?: CSSProperties;
}

export const WordsPullUp = ({
  text,
  className = '',
  showAsterisk = false,
  style,
}: WordsPullUpProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const reduced = usePrefersReducedMotion();
  const words = text.split(' ');

  return (
    <div ref={ref} className={`inline-flex flex-wrap ${className}`} style={style}>
      {words.map((word, i) => {
        const isLast = i === words.length - 1;
        return (
          <motion.span
            key={i}
            initial={reduced ? false : { y: 20, opacity: 0 }}
            animate={isInView || reduced ? { y: 0, opacity: 1 } : {}}
            transition={{ duration: 0.6, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="inline-block relative"
            style={{ marginRight: isLast ? 0 : '0.25em' }}
          >
            {word}
            {showAsterisk && isLast && (
              <span className="absolute top-[0.65em] -right-[0.3em] text-[0.31em]">*</span>
            )}
          </motion.span>
        );
      })}
    </div>
  );
};

/* ---------------- WordsPullUpMultiStyle ---------------- */
interface Segment {
  text: string;
  className?: string;
}

interface WordsPullUpMultiStyleProps {
  segments: Segment[];
  className?: string;
  style?: CSSProperties;
}

export const WordsPullUpMultiStyle = ({
  segments,
  className = '',
  style,
}: WordsPullUpMultiStyleProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const reduced = usePrefersReducedMotion();

  const words: { word: string; className?: string }[] = [];
  segments.forEach((seg) => {
    seg.text.split(' ').forEach((w) => {
      if (w) words.push({ word: w, className: seg.className });
    });
  });

  return (
    <div ref={ref} className={`inline-flex flex-wrap justify-center ${className}`} style={style}>
      {words.map((w, i) => (
        <motion.span
          key={i}
          initial={reduced ? false : { y: 20, opacity: 0 }}
          animate={isInView || reduced ? { y: 0, opacity: 1 } : {}}
          transition={{ duration: 0.6, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
          className={`inline-block ${w.className ?? ''}`}
          style={{ marginRight: '0.25em' }}
        >
          {w.word}
        </motion.span>
      ))}
    </div>
  );
};

/* ---------------- PrismaHero ---------------- */
export interface PrismaNavItem {
  label: string;
  href: string;
  isRoute?: boolean;
}

export interface PrismaHeroProps {
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaTo?: string;
  imageUrl?: string;
  imageAlt?: string;
  navItems?: PrismaNavItem[];
}

const DEFAULT_NAV: PrismaNavItem[] = [
  { label: 'Telemetry', href: '#telemetry' },
  { label: 'Pipeline', href: '#how' },
  { label: 'Modules', href: '#features' },
  { label: 'Experience', href: '/experience', isRoute: true },
  { label: 'Sign in', href: '/login', isRoute: true },
];

// Earth atmospheric limb from orbit (NASA/Unsplash)
const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=2400&q=85';

const NOISE_SVG =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.35'/%3E%3C/svg%3E\")";

/**
 * Minimalist editorial hero framed in a rounded dark-slate viewport with
 * realistic Earth-from-orbit photography, notched top navigation, and
 * pull-up display typography.
 */
export function PrismaHero({
  title = 'AirSense',
  subtitle = '40 Indian cities · Hourly Open-Meteo & CPCB atmospheric telemetry.',
  ctaLabel = 'Open dashboard',
  ctaTo = '/dashboard',
  imageUrl = DEFAULT_IMAGE,
  imageAlt = 'Earth atmospheric horizon from orbit',
  navItems = DEFAULT_NAV,
}: PrismaHeroProps) {
  const reduced = usePrefersReducedMotion();

  return (
    <section className="h-[100svh] min-h-[620px] w-full bg-[#030712] p-2 sm:p-3">
      <div className="relative h-full w-full overflow-hidden rounded-2xl md:rounded-[2rem] bg-[#040914] border border-slate-800/70">
        {/* Realistic atmospheric photography */}
        <img
          src={imageUrl}
          alt={imageAlt}
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02] brightness-[0.78] contrast-[1.08]"
        />

        {/* Subtle film grain */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20 mix-blend-overlay"
          style={{ backgroundImage: NOISE_SVG }}
        />

        {/* Deep midnight-blue gradient scrim for AA text legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#030712]/55 via-[#030712]/25 to-[#030712]/90"
        />

        {/* Centered notched top navigation */}
        <nav
          aria-label="Primary navigation"
          className="absolute left-1/2 top-0 z-20 -translate-x-1/2 max-w-[92vw]"
        >
          <div className="flex items-center gap-3 rounded-b-2xl bg-[#030712] border-x border-b border-slate-800/80 px-4 py-2 sm:gap-6 md:gap-10 md:rounded-b-3xl md:px-8">
            {navItems.map((item) =>
              item.isRoute ? (
                <Link
                  key={item.label}
                  to={item.href}
                  className="text-[11px] font-medium text-slate-300 hover:text-white transition-colors sm:text-xs md:text-[13px] whitespace-nowrap"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.label}
                  href={item.href}
                  className="text-[11px] font-medium text-slate-300 hover:text-white transition-colors sm:text-xs md:text-[13px] whitespace-nowrap"
                >
                  {item.label}
                </a>
              ),
            )}
          </div>
        </nav>

        {/* Bottom editorial lockup */}
        <div className="absolute bottom-0 left-0 right-0 z-10 px-5 pb-6 sm:px-8 sm:pb-8 md:px-10 md:pb-10">
          <div className="grid grid-cols-12 items-end gap-6">
            <div className="col-span-12 lg:col-span-8">
              <h1 className="font-display font-medium leading-[0.86] tracking-[-0.06em] text-[18vw] sm:text-[15vw] lg:text-[11.5vw] text-slate-100">
                <WordsPullUp text={title} />
              </h1>
            </div>

            <div className="col-span-12 flex flex-col gap-5 pb-1 lg:col-span-4 lg:pb-3">
              <motion.p
                initial={reduced ? false : { y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.75, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="text-xs text-slate-300 sm:text-sm md:text-[15px] leading-relaxed max-w-sm"
              >
                {subtitle}
              </motion.p>

              <motion.div
                initial={reduced ? false : { y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.75, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                <Link
                  to={ctaTo}
                  className="group inline-flex items-center gap-3 self-start rounded-full bg-slate-100 hover:bg-white py-1.5 pl-5 pr-1.5 text-sm font-semibold text-[#030712] transition-all hover:gap-4"
                >
                  <span>{ctaLabel}</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0369A1] text-white transition-transform group-hover:scale-105">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
