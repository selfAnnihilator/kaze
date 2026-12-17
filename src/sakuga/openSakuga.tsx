import type { ReactNode } from "react";
import type { AppSettings } from "../types";
import { loadSakugaFx } from "./fx";
import { trackPageVisibility } from "./pageVisibility";
import { setSakugaTheme } from "./themePreference";
import { StartupLoader } from "./loaders";
import "./styles/base.css";
import "./styles/loaders.css";

/** One full charge-up cycle (`--sk-charge-cycle`), so the startup loader never just flashes. */
const STARTUP_MIN_MS = 1000;
const startupMinimum = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ? Promise.resolve()
    : new Promise<void>((done) => setTimeout(done, STARTUP_MIN_MS));

/**
 * Opens the Sakuga interface (Settings › Interface Style › Sakuga or Sakuga Dark).
 * Called by src/main.tsx once the saved style is known; on a phone it opens the phone
 * layout (src/sakuga/phone). The Spatial and Brutalist shells are never imported here. The backend and state hooks are shared.
 */
export async function openSakuga(render: (content: ReactNode) => void, settings: AppSettings, phone = false) {
  const root = document.documentElement;
  root.dataset.ui = "sakuga";
  delete root.dataset.interface;
  setSakugaTheme(settings.interface_style === "sakuga-dark" ? "dark" : "light");
  trackPageVisibility();
  render(<StartupLoader />);
  void loadSakugaFx().catch((error) => console.warn(error));
  if (phone) {
    const [{ PhoneApp }] = await Promise.all([import("./phone/PhoneApp"), startupMinimum()]);
    render(<PhoneApp initialSettings={settings} />);
    return;
  }
  const [{ SakugaApp }] = await Promise.all([import("./SakugaApp"), startupMinimum()]);
  render(<SakugaApp initialSettings={settings} />);
}
