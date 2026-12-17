import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ViewType } from "../../viewTypes";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import { useBackStack } from "./backStack";

export type PhoneTab = "home" | "discovery" | "library" | "playlists";
export type PhoneOverlay = "player" | "upnext" | "lyrics" | "bell";

/** Views that are a tab's own screen: entering one never adds a Back entry. */
const TAB_ROOTS: Partial<Record<ViewType, PhoneTab>> = {
  home: "home", now_playing: "home", queue: "home", notifications: "home", wishlist: "home",
  discovery: "discovery", smart_mixes: "discovery",
  library: "library", albums: "library", downloads: "library",
  playlists: "playlists",
};

type Nav = Pick<AppViewsContext, "currentView" | "activeCollection" | "destination"> & {
  navigateBack: () => boolean;
  handleSelectView: (view: ViewType) => void;
};

/** The page a route shows, without the search text: typing a new search is the same page. */
export function pageIdentity(c: Pick<Nav, "currentView" | "activeCollection" | "destination">): string {
  if (c.activeCollection) return `collection:${c.activeCollection.type}:${c.activeCollection.id}`;
  if (c.destination.libraryAlbumId) return `album:${c.destination.libraryAlbumId}`;
  if (c.destination.searchQuery) return "search";
  return `view:${c.currentView}`;
}

/** Which tab lights up. Collections belong to Playlists (playlists) or Discover (mixes, charts). */
export function tabOf(c: Pick<Nav, "currentView" | "activeCollection">): PhoneTab | null {
  if (c.activeCollection) return c.activeCollection.type === "playlist" ? "playlists" : "discovery";
  return TAB_ROOTS[c.currentView] ?? null;
}

const isRootPage = (identity: string, c: Nav) =>
  identity.startsWith("view:") && TAB_ROOTS[c.currentView] !== undefined;

/**
 * Phone navigation: the app's routes plus the layers drawn over them (player, Up Next,
 * lyrics, the bell popup), all closed by Android Back. A route that isn't a tab's own
 * screen gets one Back entry; Back runs the app's navigateBack.
 */
export function usePhoneNav(c: Nav) {
  const stack = useBackStack();
  const [overlays, setOverlays] = useState<ReadonlySet<PhoneOverlay>>(() => new Set());
  const returning = useRef(false);
  const lastPage = useRef<string | null>(null);
  const routeRef = useRef(c);
  routeRef.current = c;
  const identity = pageIdentity(c);

  useEffect(() => {
    if (lastPage.current === identity) return;
    lastPage.current = identity;
    const wasBack = returning.current;
    returning.current = false;
    if (wasBack || isRootPage(identity, routeRef.current)) return;
    stack.push("route", () => {
      returning.current = true;
      if (!routeRef.current.navigateBack()) routeRef.current.handleSelectView("home");
    });
  }, [identity, stack]);

  const close = useCallback((layer: PhoneOverlay) => setOverlays((s) => {
    if (!s.has(layer)) return s;
    const next = new Set(s);
    next.delete(layer);
    return next;
  }), []);
  const open = useCallback((layer: PhoneOverlay) => {
    setOverlays((s) => new Set(s).add(layer));
    stack.push("overlay", () => close(layer));
  }, [stack, close]);
  const { clear, back } = stack;
  const { handleSelectView } = c;
  const goTab = useCallback((tab: PhoneTab) => {
    clear();
    handleSelectView(tab);
  }, [clear, handleSelectView]);
  /** Open a route above the current page (Profile, Settings): it gets its Back entry. */
  const go = useCallback((view: ViewType) => handleSelectView(view), [handleSelectView]);

  return useMemo(() => ({ overlays, open, back, goTab, go, push: stack.push }), [overlays, open, back, goTab, go, stack.push]);
}

export type PhoneNav = ReturnType<typeof usePhoneNav>;
