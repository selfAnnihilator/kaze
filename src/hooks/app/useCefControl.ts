import { useEffect, useRef } from "react";
import { isTauri } from "../../services/api";
import { parseCefUi } from "../../cefControl";

/**
 * Cef's window requests (`cef-ui` Tauri event): "search X in Kaze" opens the
 * search view with X, exactly as typing it in the top bar and pressing Enter.
 */
export function useCefControl({ setGlobalSearchQuery, handleGlobalOnlineSearch }: {
  setGlobalSearchQuery: (query: string) => void;
  handleGlobalOnlineSearch: (queryOverride?: string) => void | Promise<void>;
}) {
  // Latest handlers without re-subscribing on every render.
  const handlers = useRef({ setGlobalSearchQuery, handleGlobalOnlineSearch });
  handlers.current = { setGlobalSearchQuery, handleGlobalOnlineSearch };

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    void import("@tauri-apps/api/event").then(({ listen }) =>
      listen("cef-ui", (event) => {
        const request = parseCefUi(event.payload);
        if (!request) return;
        handlers.current.setGlobalSearchQuery(request.query);
        void handlers.current.handleGlobalOnlineSearch(request.query);
      }).then((stop) => {
        if (cancelled) stop();
        else unlisten = stop;
      }),
    ).catch((err) => console.error("[cef] could not listen for cef-ui:", err));
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);
}
