import { memo, useCallback, type ReactNode } from "react";
import type { AppSettings } from "../../types";
import type { ViewType } from "../../viewTypes";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import { useKazeApp, type KazeApp } from "../../hooks/app/useKazeApp";
import { shallowEqual } from "../../shallowEqual";
import { openSongMenu } from "../menu/songMenuStore";
import { trackTarget } from "../menu/targets";
import { useFlowProps, useNotificationsApi, useQueueActions } from "../shellHooks";
import { MiniDeck, TabBar, TopBar, TopTools } from "./PhoneChrome";
import { PhoneHome } from "./PhoneHome";
import { PhoneDiscover } from "./PhoneDiscover";
import { PhoneLibrary } from "./PhoneLibrary";
import { PhonePlaylists } from "./PhonePlaylists";
import { PhoneAlbum, PhoneCollection } from "./PhoneDetail";
import { PhoneProfile } from "./PhoneProfile";
import { PhoneSettings } from "./PhoneSettings";
import { PhonePlayer, UpNextSheet } from "./PhonePlayer";
import { PhoneLyrics } from "./PhoneLyrics";
import { BellPopup, SongSheetHost } from "./PhoneMenus";
import { tabOf, usePhoneNav, type PhoneNav } from "./usePhoneNav";
import { usePressBounce } from "./usePressBounce";
import { useThemeSystemBars } from "./useThemeSystemBars";
import "../styles/layout.css";
import "../styles/controls.css";
import "../styles/screens.css";
import "../styles/settings.css";
import "../styles/home.css";
import "../styles/chrome.css";
import "../styles/pages.css";
import "../styles/dialogs.css";
import "../styles/search.css";
import "../../presentation/mobile/mobile.css";
import "../../presentation/mobile/mobile-pages.css";
import "../../presentation/mobile/mobile-library.css";
import "../../presentation/mobile/mobile-settings.css";
import "../../presentation/mobile/mobile-motion.css";
import "./styles/phone.css";
import "./styles/phone-screens.css";
import "./styles/phone-overlays.css";
import "./styles/phone-press.css";

/**
 * Sakuga on Android (Figma "Sakuga / Android"): one routed screen, the mini deck and the
 * tab bar, and the player, Up Next, lyrics, bell and song sheets over them. Data and
 * playback are the same app hooks as every other shell; Android Back closes the top layer.
 */
export function PhoneApp({ initialSettings }: { initialSettings: AppSettings }) {
  const k = useKazeApp(initialSettings);
  useThemeSystemBars();
  usePressBounce();
  const c = k.viewContext as AppViewsContext;
  const nav = usePhoneNav({ ...c, navigateBack: k.navigateBack, handleSelectView: k.handleSelectView });
  const flow = useFlowProps(k);
  const queue = useQueueActions(c);
  const notifications = useNotificationsApi(c, k.unreadNotificationsCount);
  const p = k.playerProps;
  const { open, back, overlays } = nav;
  const openPlayer = useCallback(() => open("player"), [open]);
  const tools = <TopTools unread={k.unreadNotificationsCount} user={k.currentUser} onBell={() => open("bell")} onProfile={() => nav.go("stats")} />;
  const tab = tabOf(c);
  const home = tab === "home" && !c.activeCollection;
  const moreForPlaying = (anchor: HTMLElement) => { if (p.currentTrack) openSongMenu(trackTarget(p.currentTrack, c.albums), anchor); };
  return (
    <div className="sk-app sk-phone" data-route={home ? "home" : c.currentView}>
      {k.connectionError && (
        <div className="sk-alert" role="alert">Player connection lost. <button type="button" onClick={() => k.retryConnection.current()}>Retry</button></div>
      )}
      <main className="skp-screen">
        {home
          ? <PhoneHome p={p} flow={flow} c={c} top={<TopBar tools={tools} />} onOpenPlayer={openPlayer} />
          : <Routes c={c} k={k} nav={nav} tools={tools} />}
      </main>
      <MiniDeck p={p} onOpen={openPlayer} />
      <TabBar active={tab} onSelect={nav.goTab} />
      {overlays.has("player") && <PhonePlayer p={p} flow={flow} onClose={back} onUpNext={() => open("upnext")} onLyrics={() => open("lyrics")} onMore={moreForPlaying} />}
      {overlays.has("lyrics") && <PhoneLyrics p={p} onClose={back} />}
      {overlays.has("upnext") && <UpNextSheet entries={k.queueEntries} tracks={k.tracks} actions={queue} currentId={p.currentTrack?.id} onClose={back} />}
      {overlays.has("bell") && <BellPopup api={notifications} onClose={back} />}
      <SongSheetHost c={c} push={nav.push} back={back} />
      {k.overlays}
    </div>
  );
}

type RouteProps = { c: AppViewsContext; k: KazeApp; nav: PhoneNav; tools: ReactNode };

type Screen = (props: RouteProps, top: (title: string) => ReactNode) => ReactNode;
const discover: Screen = ({ c, k }, top) => <PhoneDiscover c={c} search={k.toolbarSearch} top={top("Discover")} />;
const library: Screen = ({ c, k }, top) => (
  <PhoneLibrary c={c} top={top("Library")} onNavigate={k.handleSelectView} onLiked={k.likedSongs ? k.handleHomeLiked : undefined} />
);

/** Screens by route; a route not listed shows a short notice. */
const SCREENS: Partial<Record<ViewType, Screen>> = {
  discovery: discover,
  smart_mixes: discover,
  library,
  albums: library,
  downloads: library,
  playlists: ({ c }, top) => <PhonePlaylists c={c} top={top("Playlists")} />,
  stats: ({ c, nav }) => <PhoneProfile c={c} onBack={nav.back} onSettings={() => nav.go("settings")} />,
  settings: ({ c, nav }) => <PhoneSettings c={c} onBack={nav.back} />,
};

function screenFor(props: RouteProps): ReactNode {
  const { c, nav, tools } = props;
  if (c.activeCollection) return <PhoneCollection c={c} onBack={nav.back} />;
  if (c.destination.libraryAlbumId) return <PhoneAlbum c={c} onBack={nav.back} />;
  const screen = SCREENS[c.currentView];
  return screen ? screen(props, (title) => <TopBar title={title} tools={tools} />) : <p className="sk-empty">This page isn’t in the Sakuga phone build.</p>;
}

/** What the routed screen reads from the app besides the view context. */
const appInputs = (k: KazeApp) => [k.unreadNotificationsCount, k.currentUser, k.toolbarSearch, k.likedSongs];
const sameInputs = (a: RouteProps, b: RouteProps) => appInputs(a.k).every((value, i) => value === appInputs(b.k)[i]);

/** The routed screen. It re-renders only when a context value it reads changed. */
const Routes = memo(function Routes(props: RouteProps) {
  return <>{screenFor(props)}</>;
}, (a, b) => a.nav === b.nav && sameInputs(a, b) && shallowEqual(a.c, b.c));
