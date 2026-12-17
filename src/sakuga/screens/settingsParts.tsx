import { type ReactNode } from "react";
import { react } from "../fx";

/** A settings panel with its katakana heading tag. */
export const SettingsSection = ({ title, tag, children }: { title: string; tag: string; children: ReactNode }) => (
  <section className="sk-panel sk-settings-section" aria-label={title}>
    <header className="sk-settings-heading">
      <h2>{title}</h2>
      <span lang="ja" aria-hidden="true">{tag}</span>
    </header>
    {children}
  </section>
);

export const SettingRow = ({ label, note, children }: { label: string; note?: ReactNode; children?: ReactNode }) => (
  <div className="sk-setting-row">
    <div className="sk-setting-text">
      <strong>{label}</strong>
      {note && <span>{note}</span>}
    </div>
    {children}
  </div>
);

/** A switch (role="switch"): the knob slides and the track floods pink when on. */
export function Toggle({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: (next: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled}
      className={`sk-toggle${on ? " is-on" : ""}`}
      onClick={(e) => { const el = e.currentTarget; onChange(!on); if (!on) react("toggle", el); }}>
      <span className="sk-toggle-knob" aria-hidden="true" />
    </button>
  );
}

/** A radio choice row with an explicit Selected label. */
export function Choice({ label, note, selected, onSelect }: { label: string; note: string; selected: boolean; onSelect?: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={selected} className={`sk-choice${selected ? " is-on" : ""}`}
      onClick={(e) => { if (!selected) react("select", e.currentTarget); onSelect?.(); }}>
      <span className="sk-radio" aria-hidden="true" />
      <span className="sk-setting-text"><strong>{label}</strong><span>{note}</span></span>
      {selected && <span className="sk-selected">SELECTED</span>}
    </button>
  );
}

export const formatBytes = (bytes: number) => {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
};
