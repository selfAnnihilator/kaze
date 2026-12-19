import { useEffect } from "react";

const ATTR = "data-bounce";

/**
 * Plays the press bounce (phone-press.css) on every tapped button. A quick tap ends before
 * `:active` is ever painted on Android, so the bounce starts from the click itself. One
 * listener, no React state; scrims and disabled buttons never bounce.
 */
export function usePressBounce() {
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>(".sk-phone button") : null;
      if (!button || button.matches(":disabled, .skp-scrim")) return;
      button.removeAttribute(ATTR);
      void button.offsetWidth; // restart the bounce on a fast second tap
      button.setAttribute(ATTR, "");
    };
    const done = (event: AnimationEvent) => {
      if (event.animationName.startsWith("skp-bounce")) (event.target as Element).removeAttribute(ATTR);
    };
    document.addEventListener("click", click, true);
    document.addEventListener("animationend", done);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("animationend", done);
    };
  }, []);
}
