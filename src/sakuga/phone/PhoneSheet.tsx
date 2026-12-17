import type { ReactNode } from "react";

/** A bottom sheet over a dimmed screen (Figma E2, G1). Tapping the dim closes it. */
export function PhoneSheet({ label, onClose, children, className = "" }: {
  label: string; onClose: () => void; children: ReactNode; className?: string;
}) {
  return (
    <div className="skp-layer" role="presentation">
      <button type="button" className="skp-scrim" aria-label="Close" onClick={onClose} />
      <section className={`skp-sheet ${className}`} role="dialog" aria-modal="true" aria-label={label}>
        <span className="skp-grabber" aria-hidden="true" />
        {children}
      </section>
    </div>
  );
}
