import { Fragment, memo, useCallback, useRef, type ReactNode } from "react";
import type { AppSettings } from "../types";
import type { ViewType } from "../viewTypes";
import type { AppViewsContext } from "../components/layout/appViews/context";
import { useKazeApp, type KazeApp } from "../hooks/app/useKazeApp";
import { usePointerFocus } from "../presentation/usePointerFocus";
import { useRouteScroll } from "../presentation/useRouteScroll";
import { shallowEqual } from "../shallowEqual";
import { TopBar, tabForView } from "./TopBar";
import { SideColumn } from "./SideColumn";
import { useFlowProps, useNotificationsApi, useQueueActions } from "./shellHooks";
import { HomeStage } from "./screens/HomeStage";
import { HomeFeed } from "./home/HomeFeed";
import { LibraryScreen } from "./screens/LibraryScreen";
import { AlbumScreen, CollectionScreen } from "./screens/DetailScreen";
import { PlaylistsScreen } from "./screens/PlaylistsScreen";
import { DiscoverScreen } from "./screens/DiscoverScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { LyricsPanel } from "./player/LyricsPanel";
import { FullscreenPlayer } from "./player/FullscreenPlayer";
import { SongMenuHost } from "./menu/SongMenu";
import "./styles/layout.css";
import "./styles/controls.css";
import "./styles/screens.css";
import "./styles/settings.css";
import "./styles/home.css";
import "./styles/chrome.css";
import "./styles/pages.css";
import "./styles/dialogs.css";
import "./styles/search.css";

/** Routes that show Home. Wishlist and the old Notifications page no longer exist here. */
const HOME_VIEWS = new Set<ViewType>(["home", "now_playing", "queue", "notifications", "wishlist"]);

/** The Sakuga shell: top tabs, the routed screen, the right column, and the shared overlays. */
export function SakugaApp({ initialSettings }: { initialSettings: AppSettings }) {
  const k = useKazeApp(initialSettings);
  const scrollRef = useRef<HTMLDivElement>(null);
  useRouteScroll(scrollRef, k.destination);
  usePointerFocus();
  const c = k.viewContext as AppViewsContext;
  const home = !c.activeCollection && !k.isLyricsActive && HOME_VIEWS.has(k.currentView);
  const flow = useFlowProps(k);
  const queue = useQueueActions(c);
  const notifications = useNotificationsApi(c, k.unreadNotificationsCount);
  const toTop = useCallback(() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }), []);
  const { currentView, navigateBack, handleSelectView } = k;
  /** The gear toggles: open Settings, or close it back to the screen before it (Home if there is none). */
  const toggleSettings = useCallback(() => {
    if (currentView !== "settings") return handleSelectView("settings");
    if (!navigateBack()) handleSelectView("home");
  }, [currentView, navigateBack, handleSelectView]);
  const side = (
    <SideColumn p={k.playerProps} mini={!home} entries={k.queueEntries} tracks={k.tracks}
      queue={queue} flow={flow} onOpenNowPlaying={k.handleOpenNowPlaying} />
  );
  return (
    <div className={`sk-app${k.isFullscreen ? " is-fullscreen" : ""}`} data-route={home ? "home" : k.currentView}>
      <TopBar active={tabForView(k.currentView, c.activeCollection?.type)} at={k.currentView} onNavigate={k.handleSelectView} onSettings={toggleSettings}
        search={k.toolbarSearch} user={k.currentUser} notifications={notifications} />
      {k.connectionError && (
        <div className="sk-alert" role="alert">Player connection lost. <button type="button" onClick={() => k.retryConnection.current()}>Retry</button></div>
      )}
      {home ? (
        <div ref={scrollRef} className="sk-home-scroll">
          <div className="sk-body sk-home-pin">
            <main className="sk-main">
              <HomeStage p={k.playerProps} onOpenOrigin={k.openableOrigin ? k.handleOpenPlayingOrigin : undefined} onFullscreen={k.toggleFullscreen} />
            </main>
            {side}
          </div>
          <HomeFeed overview={k.homeOverview} queued={c.queuedTrackIds} onPlay={c.handlePlayTrack} onQueue={c.handleEnqueueTrack}
            onOpenAlbum={c.handleSelectAlbum} onTop={toTop} />
        </div>
      ) : (
        <div className="sk-body">
          <main ref={scrollRef} className="sk-main">
            {k.isLyricsActive
              ? <LyricsPanel track={k.playerProps.currentTrack} cover={k.playerProps.coverArtUrl} onSeek={k.playerProps.onSeek} onClose={k.playerProps.onToggleLyrics} />
              : <Routes c={c} onNavigate={k.handleSelectView} onLiked={k.likedSongs ? k.handleHomeLiked : undefined} />}
          </main>
          {side}
        </div>
      )}
      {k.isFullscreen && <FullscreenPlayer p={k.playerProps} next={k.nextQueuedTrack} onExit={k.closeFullscreen} />}
      <SongMenuHost c={c} />
      {k.overlays}
    </div>
  );
}

type RouteProps = { c: AppViewsContext; onNavigate: KazeApp["handleSelectView"]; onLiked?: () => void };

const library = ({ c, onNavigate, onLiked }: RouteProps) => <LibraryScreen c={c} onNavigate={onNavigate} onLiked={onLiked} />;
const discover = ({ c }: RouteProps) => <DiscoverScreen c={c} />;

/** Screens by route; a route not listed shows a short notice. */
const SCREENS: Partial<Record<ViewType, (p: RouteProps) => ReactNode>> = {
  library: (p) => (p.c.destination.libraryAlbumId ? <AlbumScreen c={p.c} /> : library(p)),
  albums: library,
  downloads: library,
  playlists: ({ c }) => <PlaylistsScreen c={c} />,
  smart_mixes: discover,
  discovery: discover,
  stats: ({ c }) => <ProfileScreen c={c} />,
  settings: ({ c }) => <SettingsScreen c={c} />,
};

function screenFor(props: RouteProps): ReactNode {
  if (props.c.activeCollection) return <CollectionScreen c={props.c} />;
  const screen = SCREENS[props.c.currentView];
  return screen ? screen(props) : <p className="sk-empty">This page isn’t in the Sakuga build.</p>;
}

/** The routed screen. A route change remounts it; it re-renders only when a context value changed. */
const Routes = memo(function Routes(props: RouteProps) {
  const key = `${props.c.currentView}:${props.c.activeCollection?.id ?? ""}:${props.c.destination.libraryAlbumId ?? ""}`;
  return <Fragment key={key}>{screenFor(props)}</Fragment>;
}, (a, b) => a.onNavigate === b.onNavigate && a.onLiked === b.onLiked && shallowEqual(a.c, b.c));
