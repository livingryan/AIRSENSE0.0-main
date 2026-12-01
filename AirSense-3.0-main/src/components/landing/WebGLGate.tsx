import { useEffect, useRef, useState, type ReactNode } from 'react';

const MAX_ACTIVE_CONTEXTS = 2;
const activeContexts = new Set<symbol>();
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

interface WebGLGateProps {
  /** Fallback rendered when off-screen or when the 2-context cap is reached. */
  fallback: ReactNode;
  children: ReactNode;
  className?: string;
  /** Viewport margin for pre-mounting before scrolling into view. Default: 100% (1 viewport). */
  rootMargin?: string;
}

/**
 * Mounts heavy WebGL children only when the container is within `<= 1` viewport
 * of the visible screen AND fewer than 2 WebGL contexts are currently active.
 * Disposes automatically on scroll-out to prevent browser context exhaustion.
 */
export function WebGLGate({
  fallback,
  children,
  className = '',
  rootMargin = '100% 0px 100% 0px',
}: WebGLGateProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const idRef = useRef<symbol>(Symbol('webgl-gate'));
  const [inRange, setInRange] = useState(false);
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInRange(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInRange(entry.isIntersecting);
      },
      { rootMargin },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  useEffect(() => {
    const id = idRef.current;

    const tryAcquire = () => {
      if (!inRange) {
        if (activeContexts.delete(id)) {
          setGranted(false);
          notifyListeners();
        }
        return;
      }

      if (activeContexts.has(id)) {
        setGranted(true);
        return;
      }

      if (activeContexts.size < MAX_ACTIVE_CONTEXTS) {
        activeContexts.add(id);
        setGranted(true);
      } else {
        setGranted(false);
      }
    };

    tryAcquire();
    listeners.add(tryAcquire);

    return () => {
      listeners.delete(tryAcquire);
      if (activeContexts.delete(id)) {
        notifyListeners();
      }
    };
  }, [inRange]);

  return (
    <div ref={containerRef} className={className}>
      {granted ? children : fallback}
    </div>
  );
}
