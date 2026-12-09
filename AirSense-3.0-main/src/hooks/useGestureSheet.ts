import { useCallback, useRef, useState } from 'react';

interface Options {
  onDismiss: () => void;
  threshold?: number;
}

export function useGestureSheet({ onDismiss, threshold = 110 }: Options) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef(0);
  const captured = useRef<number | null>(null);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    startY.current = e.clientY;
    captured.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(true);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (captured.current !== e.pointerId) return;
    const delta = e.clientY - startY.current;
    setOffset(delta > 0 ? delta : delta * 0.25);
  }, []);

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (captured.current !== e.pointerId) return;
      captured.current = null;
      setDragging(false);
      if (offset > threshold) onDismiss();
      setOffset(0);
    },
    [offset, threshold, onDismiss],
  );

  return {
    offset,
    dragging,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}
