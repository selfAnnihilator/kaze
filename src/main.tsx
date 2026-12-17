import React from "react";
import ReactDOM from "react-dom/client";
import { executeQuery } from "./services/api";
import { readStartupSettings } from "./services/startupSettings";
import { StartupScreen } from "./components/StartupScreen";
import { MobileStartup } from "./presentation/mobile/MobileStartup";
import { isMobileDevice } from "./presentation/mobile/platform";
import { isSakugaStyle, phoneShellHint, rememberPhoneShell, shellStyle } from "./presentation/interfaceShell";
import "./styles/tokens.css";
import "./index.css";
import "./kaze-theme.css";

// Disable the native right-click context menu (Inspect Element, Reload, etc.)
document.addEventListener("contextmenu", (e) => e.preventDefault());

const rootElement = document.getElementById("root");

if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  // The phone opens on Figma A1 and keeps it until the library loads; the PC plays its intro.
  const phone = isMobileDevice();
  if (phone) document.documentElement.dataset.interface = "mobile";
  // A phone that last opened Sakuga starts on blank paper, not the Brutalist A1 screen.
  const opening = phone ? (isSakugaStyle(phoneShellHint()) ? null : <MobileStartup />) : <StartupScreen />;
  const render = (content: React.ReactNode) =>
    root.render(<React.StrictMode>{content}</React.StrictMode>);

  /** The PC's intro in its interface style; resolves when it has played. */
  const playIntro = (interfaceStyle: "spatial" | "brutalist") => new Promise<void>((resolve) => {
    document.documentElement.dataset.interface = interfaceStyle;
    render(<StartupScreen interfaceStyle={interfaceStyle} onIntroComplete={resolve} />);
  });

  const openApp = async () => {
    render(opening);
    // The phone's usual shell can load while settings arrive.
    const phoneApp = phone && !isSakugaStyle(phoneShellHint()) ? import("./App") : undefined;
    phoneApp?.catch(() => undefined);
    try {
      // Never mount a shell in a guessed interface, even for one frame.
      const settings = await readStartupSettings(executeQuery, phone);
      if (phone) {
        rememberPhoneShell(settings.interface_style);
        void import("./presentation/mobile/systemBars").then(({ matchSystemBars }) => matchSystemBars(settings.interface_style));
      }
      if (isSakugaStyle(settings.interface_style)) {
        const { openSakuga } = await import("./sakuga/openSakuga");
        await openSakuga(render, settings, phone);
        return;
      }
      const [{ App }] = await Promise.all([
        phoneApp ?? import("./App"),
        phone ? undefined : playIntro(shellStyle(settings.interface_style)),
      ]);
      render(<App initialSettings={settings} />);
    } catch (error) {
      console.error("Failed to open Kaze:", error);
      render(
        <div className="app-startup" role="alert">
          <p>Couldn’t open Kaze. Please try again.</p>
          <button className="app-startup-retry" onClick={() => void openApp()}>
            Try again
          </button>
        </div>,
      );
    }
  };
  void openApp();
}
