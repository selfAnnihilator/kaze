import { memo, useMemo, useState, type ReactElement } from "react";
import { Play, Plus } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { Album, DiscoveryRecommendation, Track } from "../../types";
import { WindowedList } from "../../presentation/WindowedList";
import { Cover, formatTime, SkButton } from "../parts";
import { react } from "../fx";
import { SongMenuButton } from "../menu/SongMenu";
import { recTarget, trackTarget } from "../menu/targets";
import { RecList, recId } from "./RecList";
import { isOwned, searchExtras, type SearchExtras } from "./searchModel";
import { Skeleton } from "../loaders";

type Filter = "all" | "songs" | "library" | "artists";
const FILTERS: readonly [Filter, string][] = [["all", "All"], ["songs", "Songs"], ["library", "In library"], ["artists", "Artists"]];

/** Search results: a top result, the songs, matches already in the library, and the artists in the results. */
export const SearchScreen = memo(function SearchScreen({ c, query }: { c: AppViewsContext; query: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const results = useMemo(() => c.currentSearchResults || [], [c.currentSearchResults]);
  const extras = useMemo(() => searchExtras(query, results, c.tracks, c.albums), [query, results, c.tracks, c.albums]);
  const searchArtist = (name: string) => { c.setGlobalSearchQuery(name); setFilter("all"); void c.handleGlobalOnlineSearch(name); };
  const loading = c.isGlobalSearching && results.length === 0;
  return (
    <div className="sk-screen sk-search-screen">
      <header className="sk-screen-head">
        <div className="sk-search-title">
          <h1>Results for <q>{query}</q></h1>
          <p>{loading ? "Searching…" : <>{results.length} songs{extras.ownedCount > 0 && <> · <b>{extras.ownedCount} already in your library</b></>}</>}</p>
        </div>
        <div className="sk-row-actions">
          <div className="sk-chips" role="tablist" aria-label="Filter results">
            {FILTERS.map(([id, label]) => (
              <button key={id} type="button" role="tab" className="sk-pick" aria-pressed={filter === id} aria-selected={filter === id}
                onClick={(e) => { if (filter !== id) react("select", e.currentTarget); setFilter(id); }}>{label}</button>
            ))}
          </div>
          <SkButton size="sm" onClick={c.handleGlobalClearSearch} fx="press">Clear search</SkButton>
        </div>
      </header>
      <FilterBody c={c} filter={filter} results={results} extras={extras} loading={loading} onArtist={searchArtist} />
    </div>
  );
});

function FilterBody({ c, filter, results, extras, loading, onArtist }: {
  c: AppViewsContext; filter: Filter; results: DiscoveryRecommendation[]; extras: SearchExtras; loading: boolean; onArtist: (name: string) => void;
}) {
  const empty = "No songs found. Try another search.";
  if (filter === "songs") return <RecList c={c} title="Songs" kana="曲" items={results} loading={loading} empty={empty} />;
  if (filter === "library") return <LibraryPanel c={c} extras={extras} full />;
  if (filter === "artists") return <ArtistsPanel artists={extras.artists} onArtist={onArtist} full />;
  const [top, ...rest] = results;
  return (
    <div className="sk-search-all">
      <div className="sk-search-top">
        {top ? <TopResult c={c} rec={top} /> : <section className="sk-panel sk-top-result">{loading ? <Skeleton rows={3} variant="cards" label="Searching" /> : <p className="sk-empty">{empty}</p>}</section>}
        <RecList c={c} title="Songs" kana="曲" items={rest} start={1} loading={loading} empty={top ? "That's the only match." : empty}
          aside={rest.length > 0 && <span className="sk-count">{rest.length} more</span>} />
      </div>
      <div className="sk-search-bottom">
        <LibraryPanel c={c} extras={extras} />
        <ArtistsPanel artists={extras.artists} onArtist={onArtist} />
      </div>
    </div>
  );
}

function TopResult({ c, rec }: { c: AppViewsContext; rec: DiscoveryRecommendation }) {
  const queued = c.queuedTrackIds.has(recId(rec));
  return (
    <section className="sk-panel sk-top-result" aria-label="Top result">
      <p className="sk-kicker">TOP RESULT <span className="sk-kana">いちばん</span></p>
      <div className="sk-top-art">
        <Cover className="sk-cover--top" src={rec.cover_art_url} alt="" />
        <span className="sk-sfx sk-top-sfx" aria-hidden="true">ドン!</span>
      </div>
      <div className="sk-top-text">
        <h2>{rec.title}</h2>
        <p>{[rec.artist, rec.album].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="sk-top-tags">
        {isOwned(rec) && <em className="sk-owned">In library</em>}
        {rec.duration_secs ? <em className="sk-owned sk-owned--plain">{formatTime(rec.duration_secs)}</em> : null}
      </div>
      <div className="sk-row-actions">
        <SkButton tone="primary" onClick={() => void c.handlePlayOnlineTrack(rec)} fx="play"><Play size={16} /> Play</SkButton>
        <SkButton disabled={queued} onClick={() => void c.handleEnqueueRecommendation(rec)} fx="queue"><Plus size={16} /> {queued ? "Queued" : "Queue"}</SkButton>
        <SongMenuButton song={recTarget(rec)} />
      </div>
    </section>
  );
}

function LibraryPanel({ c, extras, full = false }: { c: AppViewsContext; extras: SearchExtras; full?: boolean }) {
  const albums = full ? extras.libraryAlbums : extras.libraryAlbums.slice(0, 2);
  const tracks = full ? extras.libraryTracks : extras.libraryTracks.slice(0, Math.max(0, 3 - albums.length));
  const none = albums.length === 0 && tracks.length === 0;
  const albumHit = (a: Album) => (
    <LibHit key={`a${a.id}`} cover={<Cover className="sk-cover--thumb" src={a.cover_art_path} trackId={a.first_track_id} alt="" />}
      title={a.title} sub={`Album${a.track_count ? ` · ${a.track_count} songs` : ""}`} label="Open" onAct={() => c.handleSelectAlbum(a.id)} />
  );
  const trackHit = (t: Track) => (
    <LibHit key={`t${t.id}`} cover={<Cover className="sk-cover--thumb" src={t.cover_art_url} trackId={t.id} alt="" />}
      title={t.title} sub={[t.artist_name, t.album_title].filter(Boolean).join(" · ")} label="Play" onAct={() => void c.handlePlayTrack(t.id)}
      menu={<SongMenuButton song={trackTarget(t, c.albums)} />} />
  );
  return (
    <section className={`sk-panel sk-lib-panel${full ? " is-full" : ""}`} aria-label="In your library">
      <header className="sk-panel-head"><h2>In your library<span className="sk-kana">ライブラリ</span></h2></header>
      {none ? <p className="sk-empty">Nothing in your library matches.</p>
        : full ? <div className="sk-rec-body"><WindowedList items={[...albums.map(albumHit), ...tracks.map(trackHit)]} renderItem={(el) => el} rowHeight={64} label="Library matches" fill /></div>
        : <div className="sk-lib-hits">{albums.map(albumHit)}{tracks.map(trackHit)}</div>}
    </section>
  );
}

function LibHit({ cover, title, sub, label, onAct, menu }: {
  cover: ReactElement; title: string; sub: string; label: string; onAct: () => void; menu?: ReactElement;
}) {
  return (
    <div className="sk-lib-hit">
      <button type="button" className="sk-lib-hit-main" onClick={onAct}>
        {cover}
        <span className="sk-track-text"><strong>{title}</strong><span>{sub}</span></span>
        <span className="sk-lib-go">{label}</span>
      </button>
      {menu}
    </div>
  );
}

function ArtistsPanel({ artists, onArtist, full = false }: { artists: string[]; onArtist: (name: string) => void; full?: boolean }) {
  return (
    <section className={`sk-panel sk-artists-panel${full ? " is-full" : ""}`} aria-label="Artists">
      <header className="sk-panel-head"><h2>Artists in these results<span className="sk-kana">アーティスト</span></h2></header>
      {artists.length === 0 ? <p className="sk-empty">No artists yet.</p> : (
        <div className="sk-artist-row">
          {artists.map((name) => (
            <button key={name} type="button" className="sk-artist" title={`Search ${name}`} onClick={(e) => { react("select", e.currentTarget); onArtist(name); }}>
              <span className="sk-avatar sk-avatar--lg" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
              <span>{name}</span>
            </button>
          ))}
        </div>
      )}
      <p className="sk-hint">Click an artist to search their songs.</p>
    </section>
  );
}
