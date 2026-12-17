import { memo, useMemo, useState } from "react";
import { Play, Plus } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { DiscoveryRecommendation } from "../../types";
import { WindowedList } from "../../presentation/WindowedList";
import { Cover, SkButton } from "../parts";
import { react } from "../fx";
import { SongMenuButton } from "../menu/SongMenu";
import { recTarget, trackTarget } from "../menu/targets";
import { RecList, recId } from "../screens/RecList";
import { isOwned, searchExtras, type SearchExtras } from "../screens/searchModel";
import { Skeleton } from "../loaders";

type Filter = "all" | "songs" | "library" | "artists";
const FILTERS: readonly [Filter, string][] = [["all", "All"], ["songs", "Songs"], ["library", "In library"], ["artists", "Artists"]];
const EMPTY = "No songs found. Try another search.";

/** Search results (Figma C2): a top result, the songs, matches in your library, and the artists in them. */
export const PhoneSearch = memo(function PhoneSearch({ c, query, onArtist }: { c: AppViewsContext; query: string; onArtist: (name: string) => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const results = useMemo(() => c.currentSearchResults || [], [c.currentSearchResults]);
  const extras = useMemo(() => searchExtras(query, results, c.tracks, c.albums), [query, results, c.tracks, c.albums]);
  const loading = c.isGlobalSearching && results.length === 0;
  return (
    <>
      <div className="skp-chips" role="tablist" aria-label="Filter results">
        {FILTERS.map(([id, label]) => (
          <button key={id} type="button" role="tab" className="sk-pick" aria-pressed={filter === id} aria-selected={filter === id}
            onClick={(e) => { if (filter !== id) react("select", e.currentTarget); setFilter(id); }}>{label}</button>
        ))}
      </div>
      <div className="skp-fill">
        <Results c={c} filter={filter} results={results} extras={extras} loading={loading}
          onArtist={(name) => { setFilter("all"); onArtist(name); }} />
      </div>
    </>
  );
});

function Results({ c, filter, results, extras, loading, onArtist }: {
  c: AppViewsContext; filter: Filter; results: DiscoveryRecommendation[]; extras: SearchExtras; loading: boolean; onArtist: (name: string) => void;
}) {
  if (filter === "songs") return <RecList c={c} title="Songs" kana="曲" items={results} loading={loading} empty={EMPTY} />;
  if (filter === "library") return <LibraryHits c={c} extras={extras} />;
  if (filter === "artists") return <Artists artists={extras.artists} onArtist={onArtist} />;
  const [top, ...rest] = results;
  if (!top) return loading ? <Skeleton rows={4} label="Searching" /> : <p className="sk-empty">{EMPTY}</p>;
  return (
    <div className="skp-stack skp-stack--fill">
      <TopResult c={c} rec={top} />
      <RecList c={c} title="Songs" kana="曲" items={rest} start={1} loading={loading} empty="That's the only match." />
    </div>
  );
}

function TopResult({ c, rec }: { c: AppViewsContext; rec: DiscoveryRecommendation }) {
  const queued = c.queuedTrackIds.has(recId(rec));
  return (
    <section className="sk-panel skp-top-result" aria-label="Top result">
      <Cover className="sk-cover--thumb" src={rec.cover_art_url} alt="" />
      <span className="sk-track-text">
        <span className="sk-kicker">TOP RESULT{isOwned(rec) ? " · IN LIBRARY" : ""}</span>
        <strong>{rec.title}</strong>
        <span>{[rec.artist, rec.album].filter(Boolean).join(" · ")}</span>
      </span>
      <SkButton icon tone="primary" size="sm" aria-label={`Play ${rec.title}`} onClick={() => void c.handlePlayOnlineTrack(rec)} fx="play"><Play size={18} /></SkButton>
      <SkButton icon size="sm" aria-label={queued ? `${rec.title} is queued` : `Queue ${rec.title}`} disabled={queued}
        onClick={() => void c.handleEnqueueRecommendation(rec)} fx="queue"><Plus size={18} /></SkButton>
      <SongMenuButton song={recTarget(rec)} />
    </section>
  );
}

function LibraryHits({ c, extras }: { c: AppViewsContext; extras: SearchExtras }) {
  const hits = [
    ...extras.libraryAlbums.map((a) => ({ key: `a${a.id}`, title: a.title, sub: `Album${a.track_count ? ` · ${a.track_count} songs` : ""}`,
      cover: a.cover_art_path, trackId: a.first_track_id, act: () => c.handleSelectAlbum(a.id), menu: undefined })),
    ...extras.libraryTracks.map((t) => ({ key: `t${t.id}`, title: t.title, sub: [t.artist_name, t.album_title].filter(Boolean).join(" · "),
      cover: t.cover_art_url, trackId: t.id, act: () => void c.handlePlayTrack(t.id), menu: trackTarget(t, c.albums) })),
  ];
  if (!hits.length) return <p className="sk-empty">Nothing in your library matches.</p>;
  return (
    <WindowedList items={hits} rowHeight={62} label="Library matches" fill renderItem={(hit) => (
      <div className="skp-row">
        <button type="button" className="skp-row-main" onClick={(e) => { react("select", e.currentTarget); hit.act(); }}>
          <Cover className="sk-cover--thumb" src={hit.cover} trackId={hit.trackId} alt="" />
          <span className="sk-track-text"><strong>{hit.title}</strong><span>{hit.sub}</span></span>
        </button>
        {hit.menu && <SongMenuButton song={hit.menu} />}
      </div>
    )} />
  );
}

function Artists({ artists, onArtist }: { artists: string[]; onArtist: (name: string) => void }) {
  if (!artists.length) return <p className="sk-empty">No artists yet.</p>;
  return (
    <div className="skp-artists">
      {artists.map((name) => (
        <button key={name} type="button" className="skp-artist" onClick={(e) => { react("select", e.currentTarget); onArtist(name); }}>
          <span className="sk-avatar sk-avatar--lg" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}
