import { memo, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { Playlist } from "../../types";
import { executeQuery } from "../../services/api";
import { RecList } from "../screens/RecList";
import { chartCollection, mixCollection, smartMixes, useCharts } from "../screens/discoverCollections";
import { Skeleton } from "../loaders";
import { react } from "../fx";
import { PhoneCardGrid, type PhoneCardData } from "./PhoneCards";
import { PhoneSearch } from "./PhoneSearch";

type Tab = "for_you" | "trending" | "charts" | "mixes";
const TABS: readonly [Tab, string][] = [["for_you", "For You"], ["trending", "Trending"], ["charts", "Charts"], ["mixes", "Mixes"]];
export type SearchApi = { query: string; setQuery: (q: string) => void; onSearch: (q?: string) => Promise<void> };

const mixCard = (c: AppViewsContext) => (mix: Playlist): PhoneCardData => ({
  key: mix.id, title: mix.name, sub: mix.description || `${mix.track_count ?? 0} songs`, cover: mix.cover_art_url, trackId: mix.first_track_id,
  open: () => c.handleOpenCollection(mixCollection(mix)), play: () => void c.handlePlayPlaylist(mix.id),
});

/** Discover (Figma C1): search, then For You (smart mixes and picks), Trending, Charts and Mixes. Searching shows C2. */
export const PhoneDiscover = memo(function PhoneDiscover({ c, search, top }: { c: AppViewsContext; search: SearchApi; top: ReactNode }) {
  const [tab, setTab] = useState<Tab>("for_you");
  const charts = useCharts();
  const query = c.destination.searchQuery;
  const refresh = () => {
    if (tab === "charts") return void charts.refresh();
    if (tab === "mixes") return void executeQuery({ query: "RefreshSmartMixes" }).then(() => c.handleRefreshPlaylists());
    if (tab === "trending") return void c.refreshTrending();
    void c.refreshPersonalRecommendations(true);
  };
  return (
    <div className="skp-page">
      {top}
      <SearchField search={search} onClear={query ? c.handleGlobalClearSearch : undefined} />
      {query ? <PhoneSearch c={c} query={query} onArtist={(name) => { search.setQuery(name); void search.onSearch(name); }} /> : (
        <>
          <div className="skp-chips" role="tablist" aria-label="Discover">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" role="tab" className="sk-pick" aria-selected={tab === id} aria-pressed={tab === id}
                onClick={(e) => { if (tab !== id) react("tab", e.currentTarget); setTab(id); }}>{label}</button>
            ))}
            <button type="button" className="sk-icon-plain skp-refresh" aria-label="Refresh" onClick={refresh}><RefreshCw size={17} /></button>
          </div>
          <div className="skp-fill">
            {tab === "for_you" && <ForYou c={c} onMixes={() => setTab("mixes")} />}
            {tab === "trending" && <RecList c={c} title="Trending" kana="話題" items={c.worldTrending} loading={c.isTrendingLoading} empty={c.trendingError || "Nothing trending right now."} />}
            {tab === "charts" && <Charts c={c} charts={charts.charts} />}
            {tab === "mixes" && <PhoneCardGrid label="Smart mixes" cards={smartMixes(c.playlists).map(mixCard(c))}
              empty={<p className="sk-empty">Your mixes are getting ready. Try Refresh, or set your music taste in Settings.</p>} />}
          </div>
        </>
      )}
    </div>
  );
});

/** The search box: typing stays local; Search on the keyboard runs it (debounced by the app). */
function SearchField({ search, onClear }: { search: SearchApi; onClear?: () => void }) {
  const [text, setText] = useState(search.query);
  useEffect(() => setText(search.query), [search.query]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    search.setQuery(text);
    void search.onSearch(text);
  };
  return (
    <form className="skp-search" role="search" onSubmit={submit}>
      <Search size={17} aria-hidden="true" />
      <input type="search" enterKeyHint="search" aria-label="Search songs and artists" placeholder="Search songs, artists…" value={text}
        onChange={(e) => setText(e.target.value)} />
      {onClear && <button type="button" className="sk-icon-plain" aria-label="Clear search" onClick={() => { setText(""); onClear(); }}><X size={17} /></button>}
    </form>
  );
}

/** Four smart mixes as tiles, then picks for you. */
function ForYou({ c, onMixes }: { c: AppViewsContext; onMixes: () => void }) {
  const mixes = useMemo(() => smartMixes(c.playlists).slice(0, 4), [c.playlists]);
  return (
    <div className="skp-stack">
      {mixes.length > 0 && (
        <section aria-label="Smart mixes">
          <header className="skp-section-head"><h2>Smart Mixes</h2><button type="button" className="sk-link" onClick={onMixes}>See all</button></header>
          <div className="skp-mix-tiles">
            {mixes.map((mix, i) => (
              <button key={mix.id} type="button" className={`sk-panel skp-mix-tile skp-mix-tile--${i}`}
                onClick={(e) => { react("select", e.currentTarget); c.handleOpenCollection(mixCollection(mix)); }}>
                <strong>{mix.name}</strong><span>{mix.description || `${mix.track_count ?? 0} songs`}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <RecList c={c} title="For You" kana="おすすめ" items={c.discoveryRecs} loading={false} empty="Play a few songs and Kaze will suggest more." />
    </div>
  );
}

function Charts({ c, charts }: { c: AppViewsContext; charts: ReturnType<typeof useCharts>["charts"] }) {
  if (charts === null) return <Skeleton rows={6} variant="cards" label="Loading charts" />;
  const cards: PhoneCardData[] = charts.map((chart) => ({
    key: chart.id, title: chart.title, sub: "Top songs", cover: chart.image,
    open: () => c.handleOpenCollection(chartCollection(chart)), play: () => void c.handlePlayDiscoveredCollection(chartCollection(chart)),
  }));
  return <PhoneCardGrid label="Charts" cards={cards} empty={<p className="sk-empty">No charts right now. Try Refresh.</p>} />;
}
