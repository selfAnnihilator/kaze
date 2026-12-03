/**
 * Requests from Cef, the desktop voice assistant, sent through Kaze's local
 * control socket (Rust feature `cef-control`, local builds only). Release
 * builds never emit `cef-ui`, so this is inert there. Import-free for node tests.
 */
export type CefUiRequest = { action: "search"; query: string };

/** The `cef-ui` event payload -> a request, or null when it isn't one we know. */
export function parseCefUi(payload: unknown): CefUiRequest | null {
  if (!payload || typeof payload !== "object") return null;
  const { action, query } = payload as { action?: unknown; query?: unknown };
  if (action !== "search" || typeof query !== "string") return null;
  const q = query.trim().slice(0, 200);
  return q ? { action: "search", query: q } : null;
}
