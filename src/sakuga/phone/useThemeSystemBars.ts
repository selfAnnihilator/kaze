import { useEffect } from "react";
import { matchSystemBars } from "../../presentation/mobile/systemBars";
import { useSakugaTheme } from "../themePreference";

/**
 * Sakuga and Sakuga Dark switch in place, without reopening the app, so the
 * status bar icons follow the theme here too: dark over paper, light at night.
 */
export function useThemeSystemBars() {
  const theme = useSakugaTheme();
  useEffect(() => matchSystemBars(theme === "dark" ? "sakuga-dark" : "sakuga"), [theme]);
}
