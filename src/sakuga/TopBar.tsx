import { memo, useEffect, useState, type FormEvent } from "react";
import { Search, Settings } from "lucide-react";
import type { ViewType } from "../viewTypes";
import type { UserProfile } from "../types";
import { react } from "./fx";
import { NotificationsBell, type NotificationsApi } from "./chrome/NotificationsPopover";

export type SakugaTab = "home" | "library" | "discovery" | "playlists";

const TABS: readonly [SakugaTab, string][] = [
  ["home", "Home"],
  ["library", "Library"],
  ["discovery", "Discover"],
  ["playlists", "Playlists"],
];

const TAB_OF_VIEW: Partial<Record<ViewType, SakugaTab>> = {
  home: "home", now_playing: "home", queue: "home",
  library: "library", albums: "library", downloads: "library",
  discovery: "discovery", smart_mixes: "discovery",
  playlists: "playlists",
};

/** Which top tab a route belongs to. An open collection belongs to its own tab; smart mixes and charts live in Discover.
 *  Profile and Settings sit outside the tabs. */
export function tabForView(view: ViewType, collectionType?: string): SakugaTab | null {
  if (collectionType) return collectionType === "playlist" ? "playlists" : "discovery";
  return TAB_OF_VIEW[view] ?? null;
}

type Search = { query: string; setQuery: (q: string) => void; onSearch: (q?: string) => Promise<void> };

export const TopBar = memo(function TopBar({ active, at, onNavigate, onSettings, search, user, notifications }: {
  active: SakugaTab | null;
  /** The current route, to light up Profile or Settings. */
  at: ViewType;
  onNavigate: (view: ViewType) => void;
  /** Opens Settings, or closes it back to the previous screen when it is open. */
  onSettings: () => void;
  search: Search;
  user: UserProfile | null;
  notifications: NotificationsApi;
}) {
  const name = user?.display_name || user?.username;
  return (
    <header className="sk-topbar">
      <button type="button" className="sk-brand" aria-label="Kaze Home" onClick={() => onNavigate("home")}>
        <span className="sk-brand-mark" lang="ja" aria-hidden="true">風</span>
        <span className="sk-brand-word">KAZE</span>
      </button>
      <nav className="sk-tabs" aria-label="Main navigation">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" className="sk-tab" aria-current={active === id ? "page" : undefined}
            onClick={(e) => { if (active !== id) react("tab", e.currentTarget); onNavigate(id); }}>
            {label}
          </button>
        ))}
      </nav>
      <div className="sk-topbar-tools">
        <SearchBox search={search} />
        <NotificationsBell api={notifications} />
        <button type="button" className={`sk-avatar${at === "stats" ? " is-on" : ""}`} aria-label={name ? `Profile and stats for ${name}` : "Profile and stats"}
          onClick={() => onNavigate("stats")}>
          {user?.avatar_data_url ? <img src={user.avatar_data_url} alt="" /> : (name || "K").slice(0, 1).toUpperCase()}
        </button>
        <button type="button" className={`sk-button sk-button--plain sk-button--sm sk-button--icon${at === "settings" ? " is-on" : ""}`}
          aria-label={at === "settings" ? "Close settings" : "Settings"} aria-pressed={at === "settings"} onClick={onSettings}>
          <Settings size={18} />
        </button>
      </div>
    </header>
  );
});

/** Online search. Typing stays local to this box; Enter searches and opens Discover. */
function SearchBox({ search }: { search: Search }) {
  const [text, setText] = useState(search.query);
  useEffect(() => setText(search.query), [search.query]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    search.setQuery(text);
    void search.onSearch(text);
  };
  return (
    <form className="sk-search" role="search" onSubmit={submit}>
      <Search size={18} aria-hidden="true" />
      <input type="search" aria-label="Search songs and artists" placeholder="Search songs, artists…" value={text}
        onChange={(e) => setText(e.target.value)} />
    </form>
  );
}
