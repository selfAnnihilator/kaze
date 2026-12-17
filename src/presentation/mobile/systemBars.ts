import { invoke } from "@tauri-apps/api/core";

/** True when the phone's interface draws on a light page: only Sakuga (light). */
export const lightPageFor = (style?: string | null) => style === "sakuga";

/**
 * Android draws the status and navigation bar icons from the system theme, so a
 * dark-mode phone shows white icons over Sakuga's white paper. Each interface
 * asks for icons that read on its own background. Best effort: a failure keeps
 * the system's choice.
 */
export function matchSystemBars(style?: string | null) {
  invoke("android_set_system_bars", { lightBackground: lightPageFor(style) }).catch(() => undefined);
}
