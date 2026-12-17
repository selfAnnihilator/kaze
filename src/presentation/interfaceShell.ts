/**
 * Every interface the PC can open, as saved in the `interface_style` setting.
 * Spatial and Brutalist share the main shell (src/App.tsx). Sakuga is its own
 * shell (src/sakuga), so moving into or out of it reopens the window; playback
 * lives in the Rust backend and keeps going.
 */
export type SavedInterfaceStyle = "spatial" | "brutalist" | "sakuga" | "sakuga-dark";
export type SakugaStyle = "sakuga" | "sakuga-dark";

export const INTERFACE_CHOICES: readonly { style: SavedInterfaceStyle; label: string }[] = [
  { style: "spatial", label: "Spatial" },
  { style: "brutalist", label: "Brutalist" },
  { style: "sakuga", label: "Sakuga" },
  { style: "sakuga-dark", label: "Sakuga Dark" },
];

export const isSakugaStyle = (style?: string | null): style is SakugaStyle =>
  style === "sakuga" || style === "sakuga-dark";

/** The main shell's look for a saved style; Sakuga styles never reach it. */
export const shellStyle = (style?: string | null): "spatial" | "brutalist" =>
  style === "brutalist" ? "brutalist" : "spatial";

/** Opens the window again in the interface just saved. */
export function reopenWindow() {
  window.location.reload();
}

const PHONE_SHELL_KEY = "kaze.phone-shell";

/**
 * Only a hint for the phone's first frame (blank Sakuga paper or the Brutalist A1 screen)
 * before settings arrive; the saved setting always decides which shell opens.
 */
export function phoneShellHint(): string | undefined {
  try { return window.localStorage.getItem(PHONE_SHELL_KEY) ?? undefined; } catch { return undefined; }
}

export function rememberPhoneShell(style?: string) {
  try { window.localStorage.setItem(PHONE_SHELL_KEY, style || "brutalist"); } catch { /* private mode: no hint next time */ }
}
