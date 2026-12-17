import { useCallback, useEffect, useRef } from "react";

/** A route entry is skipped when tabs clear the stack; an overlay entry always closes. */
export type BackKind = "route" | "overlay";
type Entry = { kind: BackKind; onBack: () => void };

/**
 * Ties the phone's open layers to browser history, so Android Back closes the top one
 * instead of leaving the app. Every layer is one history entry that records its depth;
 * whenever history moves back (hardware Back, `back`, or `clear`), each layer above the
 * new depth runs its `onBack`.
 */
export function useBackStack() {
  const stack = useRef<Entry[]>([]);
  const clearing = useRef(false);
  // Entries left from before a reload belong to another session: they count as depth 0.
  const session = useRef(`${Date.now()}:${Math.random()}`);

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const own = event.state?.skSession === session.current;
      const depth = own && typeof event.state?.skDepth === "number" ? event.state.skDepth : 0;
      while (stack.current.length > depth) {
        const entry = stack.current.pop();
        if (entry && !(clearing.current && entry.kind === "route")) entry.onBack();
      }
      clearing.current = false;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const push = useCallback((kind: BackKind, onBack: () => void) => {
    stack.current.push({ kind, onBack });
    window.history.pushState({ skDepth: stack.current.length, skSession: session.current }, "");
  }, []);
  /** Close the top layer, exactly like the hardware Back button. */
  const back = useCallback(() => {
    if (stack.current.length) window.history.back();
  }, []);
  /** Close everything (a tab was chosen): overlays close, route entries just go. */
  const clear = useCallback(() => {
    const n = stack.current.length;
    if (!n) return;
    clearing.current = true;
    window.history.go(-n);
  }, []);
  const depth = useCallback(() => stack.current.length, []);
  return { push, back, clear, depth };
}

export type BackStack = ReturnType<typeof useBackStack>;
