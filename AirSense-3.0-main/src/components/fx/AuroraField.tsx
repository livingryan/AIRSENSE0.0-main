interface AuroraFieldProps {
  className?: string;
  intensity?: number;
}

export function AuroraField({ className = '', intensity = 1 }: AuroraFieldProps) {
  return (
    <div
      className={`fx-aurora ${className}`}
      aria-hidden="true"
      style={{ opacity: intensity }}
    >
      <span className="fx-aurora-blob" />
      <span className="fx-aurora-blob" />
      <span className="fx-aurora-blob" />
    </div>
  );
}
