import type { HTMLAttributes, ReactNode } from 'react';

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  spotlightDisabled?: boolean;
}

/**
 * Clean architectural card surface adhering to the minimal editorial system.
 */
export function SpotlightCard({
  children,
  className = '',
  spotlightDisabled,
  ...rest
}: SpotlightCardProps) {
  void spotlightDisabled;
  return (
    <div
      className={`relative border border-[var(--color-border)] bg-[var(--color-surface)] transition-colors duration-150 ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
