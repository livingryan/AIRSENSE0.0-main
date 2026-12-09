export function GrainOverlay({ opacity }: { opacity?: number }) {
  return (
    <div
      className="fx-grain"
      aria-hidden="true"
      style={opacity !== undefined ? { opacity } : undefined}
    />
  );
}
