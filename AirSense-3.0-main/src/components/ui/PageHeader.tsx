import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
}

/** Consistent page header: title block left, contextual actions right. */
export function PageHeader({ title, description, meta, actions }: PageHeaderProps) {
  return (
    <header className="page-head">
      <div className="page-head-copy">
        {meta && <div className="mb-1.5">{meta}</div>}
        <h1 className="page-title font-display text-[24px] sm:text-[26px] font-semibold tracking-[-0.025em] leading-tight">
          {title}
        </h1>
        {description && <p className="page-head-sub">{description}</p>}
      </div>
      {actions && <div className="page-head-actions">{actions}</div>}
    </header>
  );
}

/** Small monospaced metadata line (timestamps, source labels). */
export function MetaLine({ children }: { children: ReactNode }) {
  return <span className="mono-label uppercase text-muted">{children}</span>;
}