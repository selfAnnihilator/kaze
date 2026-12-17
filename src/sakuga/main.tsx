import React from "react";
import ReactDOM from "react-dom/client";
import { executeQuery } from "../services/api";
import { readStartupSettings } from "../services/startupSettings";
import { loadSakugaFx } from "./fx";
import "../styles/tokens.css";
import "../index.css";
import "./styles/base.css";

/**
 * Entry of the experimental Sakuga UI. This build opens only Sakuga: the Spatial,
 * Brutalist and phone shells are never imported. The backend and all state hooks
 * are the same ones the regular app uses.
 */
document.addEventListener("contextmenu", (e) => e.preventDefault());
document.documentElement.dataset.ui = "sakuga";

const rootElement = document.getElementById("root");
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  const render = (content: React.ReactNode) => root.render(<React.StrictMode>{content}</React.StrictMode>);
  const openApp = async () => {
    render(<div className="sk-startup" role="status"><span>KAZE</span><span lang="ja">風</span></div>);
    void loadSakugaFx().catch((error) => console.warn(error));
    try {
      const [{ SakugaApp }, settings] = await Promise.all([
        import("./SakugaApp"),
        readStartupSettings(executeQuery, false),
      ]);
      render(<SakugaApp initialSettings={settings} />);
    } catch (error) {
      console.error("Failed to open Kaze:", error);
      render(
        <div className="sk-startup" role="alert">
          <p>Couldn’t open Kaze. Please try again.</p>
          <button className="sk-button" onClick={() => void openApp()}>Try again</button>
        </div>,
      );
    }
  };
  void openApp();
}
