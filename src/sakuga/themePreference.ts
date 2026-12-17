import { useSyncExternalStore } from "react";

/** Sakuga's light or dark theme, from the saved Interface Style ("sakuga" / "sakuga-dark"). */
export type SakugaTheme = "light" | "dark";
const listeners = new Set<() => void>();
let theme: SakugaTheme = "light";

/** Puts the theme on <html data-theme>; the dark palette in tokens.css keys off it. */
export function applyTheme(root: HTMLElement = document.documentElement) {
  if (theme === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
}

export const sakugaTheme = () => theme;

export function setSakugaTheme(next: SakugaTheme) {
  theme = next;
  applyTheme();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSakugaTheme = () => useSyncExternalStore(subscribe, sakugaTheme, sakugaTheme);
