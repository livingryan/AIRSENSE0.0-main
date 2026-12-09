import { useEffect, type ReactNode } from 'react';
import { useGestureSheet } from '@/hooks/useGestureSheet';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  peek?: boolean;
}

export function BottomSheet({ open, onClose, title, children, peek = false }: Props) {
  const { offset, dragging, handlers } = useGestureSheet({ onDismiss: onClose });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="sheet-root" role="dialog" aria-modal="true" aria-label={title ?? 'Details'}>
      <button className="sheet-scrim" type="button" aria-label="Close" onClick={onClose} />
      <div
        className={`sheet ${peek ? 'is-peek' : ''} ${dragging ? 'is-dragging' : ''}`}
        style={{ transform: `translateY(${Math.max(0, offset)}px)` }}
      >
        <div className="sheet-grip" {...handlers}>
          <span className="sheet-grip-bar" aria-hidden="true" />
          {title && <span className="sheet-title">{title}</span>}
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
