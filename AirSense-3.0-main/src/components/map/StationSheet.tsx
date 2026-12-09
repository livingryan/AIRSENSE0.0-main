import type { ReactNode } from 'react';
import { BottomSheet } from '@/components/mobile';
import { useIsMobile } from '@/hooks/useMediaQuery';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function StationSheet({ open, onClose, title, subtitle, children }: Props) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <BottomSheet open={open} onClose={onClose} title={title}>
        {subtitle && <p className="ssheet-sub">{subtitle}</p>}
        {children}
      </BottomSheet>
    );
  }

  if (!open) return null;

  return (
    <aside className="ssheet-rail" aria-label={title}>
      <header className="ssheet-head">
        <div>
          <h3 className="ssheet-title">{title}</h3>
          {subtitle && <p className="ssheet-sub">{subtitle}</p>}
        </div>
        <button type="button" className="ssheet-close" onClick={onClose} aria-label="Close details">
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </header>
      <div className="ssheet-body">{children}</div>
    </aside>
  );
}
