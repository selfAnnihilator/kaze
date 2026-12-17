import { useState } from "react";
import { dispatchCommand } from "../services/api";
import { INTERFACE_CHOICES, isSakugaStyle, reopenWindow, type SavedInterfaceStyle } from "../presentation/interfaceShell";
import { setSakugaTheme, useSakugaTheme, type SakugaTheme } from "./themePreference";
import { Choice, SettingsSection } from "./screens/settingsParts";

const NOTES: Record<SavedInterfaceStyle, string> = {
  sakuga: "Light paper, ink lines, anime impact effects",
  "sakuga-dark": "The same drawing at night: dark ink, soft light text",
  spatial: "Reopens Kaze in the Spatial interface",
  brutalist: "Reopens Kaze in the Brutalist interface",
};
const themeOf = (style: SavedInterfaceStyle): SakugaTheme => (style === "sakuga-dark" ? "dark" : "light");

/**
 * Saves the Interface Style. Sakuga and Sakuga Dark switch at once; Spatial and
 * Brutalist are the main shell, so the window reopens there once the choice is saved.
 */
export function useInterfaceChoice() {
  const theme = useSakugaTheme();
  const current: SavedInterfaceStyle = theme === "dark" ? "sakuga-dark" : "sakuga";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const select = async (next: SavedInterfaceStyle) => {
    if (saving || next === current) return;
    setSaving(true);
    setError(null);
    if (isSakugaStyle(next)) setSakugaTheme(themeOf(next));
    try {
      await dispatchCommand({ command: "SetInterfaceStyle", payload: { style: next } });
      if (!isSakugaStyle(next)) reopenWindow();
    } catch {
      setSakugaTheme(theme);
      setError("Couldn’t save Interface style. Your previous style is back. Try again.");
    } finally {
      setSaving(false);
    }
  };
  return { current, saving, error, select };
}

export function InterfaceStyle() {
  const { current, saving, error, select } = useInterfaceChoice();
  const order = [...INTERFACE_CHOICES].sort((a, b) => Number(isSakugaStyle(b.style)) - Number(isSakugaStyle(a.style)));
  return (
    <SettingsSection title="Interface style" tag="画風">
      <div role="radiogroup" aria-label="Interface style" aria-busy={saving} className="sk-choices">
        {order.map(({ style, label }) => (
          <Choice key={style} label={label} note={NOTES[style]} selected={current === style} onSelect={() => void select(style)} />
        ))}
      </div>
      {saving && <p className="sk-note" role="status">Saving Interface style…</p>}
      {error && <p className="sk-note" role="alert">{error}</p>}
    </SettingsSection>
  );
}
