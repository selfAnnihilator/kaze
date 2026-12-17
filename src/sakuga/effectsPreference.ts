import { useSyncExternalStore } from "react";

/** Sakuga's "Impact effects" switch. A display preference of this device only. */
const KEY = "kaze.sakuga.effects";
const listeners = new Set<() => void>();
let enabled = readStored();
markRoot();

/** Mirrors the switch on <html data-fx="off"> so CSS-only loops (the playing pulse) obey it too. */
function markRoot() {
  if (typeof document === "undefined") return;
  if (enabled) delete document.documentElement.dataset.fx;
  else document.documentElement.dataset.fx = "off";
}

function readStored(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export const effectsEnabled = () => enabled;

export function setEffectsEnabled(next: boolean) {
  enabled = next;
  markRoot();
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
  } catch {
    /* private storage unavailable: keep it for this session */
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useEffectsEnabled = () => useSyncExternalStore(subscribe, effectsEnabled, effectsEnabled);
