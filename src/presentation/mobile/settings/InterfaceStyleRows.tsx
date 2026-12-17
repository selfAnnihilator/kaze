import { useState } from "react";
import { dispatchCommand } from "../../../services/api";
import { reopenWindow, type SavedInterfaceStyle } from "../../interfaceShell";
import { SettingsHead } from "./SettingsHead";

const CHOICES: readonly [SavedInterfaceStyle, string, string][] = [
  ["brutalist", "Brutalist", "This look: ink black, coral, raw grid"],
  ["sakuga", "Sakuga", "Light paper, ink lines, anime impact effects"],
  ["sakuga-dark", "Sakuga Dark", "The same drawing at night"],
];

/** Interface style on the phone: Brutalist (this shell) or Sakuga. A new choice is saved, then the app reopens in it. */
export function InterfaceStyleRows() {
  const [saving, setSaving] = useState<SavedInterfaceStyle | null>(null);
  const [error, setError] = useState(false);
  const choose = async (style: SavedInterfaceStyle) => {
    if (saving || style === "brutalist") return;
    setSaving(style);
    setError(false);
    try {
      await dispatchCommand({ command: "SetInterfaceStyle", payload: { style } });
      reopenWindow();
    } catch {
      setError(true);
      setSaving(null);
    }
  };
  return (
    <>
      <SettingsHead num="05" title="INTERFACE STYLE" />
      <div role="radiogroup" aria-label="Interface style">
        {CHOICES.map(([style, title, sub]) => (
          <button key={style} type="button" role="radio" aria-checked={style === "brutalist"} className="m-set-row" disabled={!!saving}
            onClick={() => void choose(style)}>
            <span className="m-set-row__text"><strong>{title}</strong><span>{saving === style ? "Opening…" : sub}</span></span>
            <span className={`m-switch ${style === "brutalist" ? "is-on" : ""}`} aria-hidden="true"><span className="m-switch__knob" /></span>
          </button>
        ))}
      </div>
      {error && <p className="m-set-note is-error" role="alert">Couldn’t switch the interface style. Try again.</p>}
    </>
  );
}
