import { useEffect, useRef } from 'react';

type Callback = (dt: number, elapsed: number) => void;

const subscribers = new Set<Callback>();
let running = false;
let raf = 0;
let last = 0;
let elapsed = 0;

function tick(now: number) {
  const dt = last ? Math.min(64, now - last) : 16;
  last = now;
  elapsed += dt;
  for (const cb of subscribers) cb(dt, elapsed);
  raf = requestAnimationFrame(tick);
}

function start() {
  if (running || !subscribers.size) return;
  running = true;
  last = 0;
  raf = requestAnimationFrame(tick);
}

function stop() {
  running = false;
  cancelAnimationFrame(raf);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stop();
    else start();
  });
}

export function useRafLoop(callback: Callback, enabled = true): void {
  const ref = useRef(callback);
  ref.current = callback;

  useEffect(() => {
    if (!enabled) return;
    const fn: Callback = (dt, e) => ref.current(dt, e);
    subscribers.add(fn);
    start();
    return () => {
      subscribers.delete(fn);
      if (!subscribers.size) stop();
    };
  }, [enabled]);
}
