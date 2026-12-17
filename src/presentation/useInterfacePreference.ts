import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { dispatchCommand } from "../services/api";
import type { AppSettings } from "../types";
import type { InterfaceStyle } from "./InterfaceContext";
import { isMobileDevice } from "./mobile/platform";
import { isSakugaStyle, reopenWindow, shellStyle, type SavedInterfaceStyle } from "./interfaceShell";

export function useInterfacePreference(settings: AppSettings | null) {
  const [style, setStyle] = useState<InterfaceStyle>(
    shellStyle(settings?.interface_style),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  useEffect(() => {
    if (!pending.current && settings?.interface_style)
      setStyle(shellStyle(settings.interface_style));
  }, [settings?.interface_style]);
  // Phones always get the mobile interface; it is never saved as a preference.
  const effective: InterfaceStyle = isMobileDevice() ? "mobile" : style;
  useLayoutEffect(() => {
    document.documentElement.dataset.interface = effective;
  }, [effective]);
  const select = useCallback(
    async (next: SavedInterfaceStyle | InterfaceStyle) => {
      if (pending.current || next === style || next === "mobile") return;
      // Sakuga is its own shell: save, then reopen the window there.
      const leaving = isSakugaStyle(next);
      const previous = style;
      pending.current = true;
      setError(null);
      setSaving(true);
      if (!isSakugaStyle(next)) setStyle(next);
      try {
        await dispatchCommand({
          command: "SetInterfaceStyle",
          payload: { style: next },
        });
        if (leaving) reopenWindow();
      } catch {
        setStyle(previous);
        setError(
          "Couldn’t save Interface Style. Your previous style has been restored. Try again.",
        );
      } finally {
        pending.current = false;
        setSaving(false);
      }
    },
    [style],
  );
  return { style: effective, saving, error, select };
}
