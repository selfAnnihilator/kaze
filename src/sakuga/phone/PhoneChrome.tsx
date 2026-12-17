import { memo, type ReactNode } from "react";
import { Bell, ChevronLeft, Compass, House, Library, ListMusic, Pause, Play } from "lucide-react";
import type { NowPlayingBarProps } from "../../components/NowPlayingBar";
import type { UserProfile } from "../../types";
import { Cover } from "../parts";
import { react } from "../fx";
import { LikeButton } from "../player/Transport";
import { usePlaybackSelector } from "../../services/playbackProgress";
import type { PhoneTab } from "./usePhoneNav";

const TABS: readonly [PhoneTab, string, typeof House][] = [
  ["home", "Home", House],
  ["discovery", "Discover", Compass],
  ["library", "Library", Library],
  ["playlists", "Playlists", ListMusic],
];

/** The 風 tile and KAZE word (Figma B1). */
export const Brand = () => (
  <span className="skp-brand">
    <span className="sk-brand-mark" lang="ja" aria-hidden="true">風</span>
    <span className="sk-brand-word">KAZE</span>
  </span>
);

/** Bell (with its unread count) and the profile tile, on every tab's top bar. */
export const TopTools = memo(function TopTools({ unread, user, onBell, onProfile }: {
  unread: number; user: UserProfile | null; onBell: () => void; onProfile: () => void;
}) {
  const name = user?.display_name || user?.username;
  return (
    <div className="skp-tools">
      <button type="button" className="sk-button sk-button--plain sk-button--sm sk-button--icon skp-bell"
        aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} onClick={(e) => { react("toggle", e.currentTarget); onBell(); }}>
        <Bell size={17} />
        {unread > 0 && <span className="sk-badge" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
      </button>
      <button type="button" className="sk-avatar skp-avatar" aria-label={name ? `Profile and stats for ${name}` : "Profile and stats"} onClick={onProfile}>
        {user?.avatar_data_url ? <img src={user.avatar_data_url} alt="" /> : (name || "K").slice(0, 1).toUpperCase()}
      </button>
    </div>
  );
});

/** A tab's top bar: the brand on Home, otherwise the tab's title. */
export const TopBar = ({ title, tools }: { title?: string; tools: ReactNode }) => (
  <header className="skp-topbar">
    {title ? <h1 className="skp-title">{title}</h1> : <Brand />}
    {tools}
  </header>
);

/** A page's top bar: back, the page name, and an optional action. */
export const BackBar = ({ title, onBack, action }: { title: string; onBack: () => void; action?: ReactNode }) => (
  <header className="skp-topbar skp-topbar--page">
    <button type="button" className="sk-button sk-button--plain sk-button--sm sk-button--icon" aria-label="Back" onClick={onBack}><ChevronLeft size={20} /></button>
    <h1 className="skp-page-title">{title}</h1>
    <span className="skp-topbar-slot">{action}</span>
  </header>
);

/** The four tabs in an inked bar (Figma "Tab bar"). */
export const TabBar = memo(function TabBar({ active, onSelect }: { active: PhoneTab | null; onSelect: (tab: PhoneTab) => void }) {
  return (
    <nav className="skp-tabbar" aria-label="Main navigation">
      <div className="skp-tabs">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} type="button" className="skp-tab" aria-current={active === id ? "page" : undefined}
            onClick={(e) => { if (active !== id) react("tab", e.currentTarget); onSelect(id); }}>
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
});

/** The song playing, above the tabs: tap to open the player. */
export const MiniDeck = memo(function MiniDeck({ p, onOpen }: { p: NowPlayingBarProps; onOpen: () => void }) {
  const track = p.currentTrack;
  if (!track) return null;
  const playing = p.playbackState.is_playing;
  return (
    <div className="skp-mini">
      <div className="sk-panel skp-mini-card">
        <button type="button" className="skp-mini-open" aria-label={`Open player: ${track.title}`} onClick={onOpen}>
          <Cover className="sk-cover--thumb" src={p.coverArtUrl || track.cover_art_url} trackId={track.id} alt="" />
          <span className="sk-track-text"><strong>{track.title}</strong><span>{track.artist_name || "Unknown artist"}</span></span>
        </button>
        <LikeButton p={p} label={false} />
        <button type="button" className="sk-button sk-button--primary sk-button--sm sk-button--icon" aria-label={playing ? "Pause" : "Play"}
          onClick={(e) => { const el = e.currentTarget; p.onPlayPause(); react(playing ? "pause" : "play", el); }}>
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <MiniProgress />
      </div>
    </div>
  );
});

/** Mini deck progress in 1/200 steps, so the line re-renders a few times a second at most. */
const progressOf = (position: number, duration: number) => (duration > 0 ? Math.round(Math.min(1, position / duration) * 200) / 200 : 0);

/** The pink line along the mini deck's foot; only it re-renders as the song plays. */
function MiniProgress() {
  const fraction = usePlaybackSelector(progressOf);
  return <span className="skp-mini-progress" aria-hidden="true" style={{ transform: `scaleX(${fraction})` }} />;
}
