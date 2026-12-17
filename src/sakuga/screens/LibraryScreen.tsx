import { memo } from "react";
import { Play, Shuffle } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { Track } from "../../types";
import type { ViewType } from "../../viewTypes";
import { AlbumGrid } from "../AlbumGrid";
import { TrackList, type SongRow } from "../TrackList";
import { SkButton } from "../parts";
import { react } from "../fx";
import { trackTarget } from "../menu/targets";

const LIBRARY_TABS: readonly [ViewType | "liked", string][] = [
  ["albums", "Albums"],
  ["library", "Songs"],
  ["downloads", "Downloads"],
  ["liked", "Liked"],
];

/** The ⋯ menu for rows built from these tracks. */
const menuFrom = (tracks: Track[], c: AppViewsContext) => {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  return (row: SongRow) => { const t = byId.get(row.id); return t ? trackTarget(t, c.albums) : null; };
};

export const localRows = (tracks: Track[]): SongRow[] =>
  tracks.map((t) => ({ id: t.id, title: t.title, artist: t.artist_name || "Unknown Artist", duration: t.duration_secs }));

/** Library: albums, your own songs, Kaze downloads, and a door to Liked. */
export const LibraryScreen = memo(function LibraryScreen({ c, onNavigate, onLiked }: {
  c: AppViewsContext;
  onNavigate: (view: ViewType) => void;
  onLiked?: () => void;
}) {
  const view = c.currentView === "downloads" || c.currentView === "library" ? c.currentView : "albums";
  return (
    <div className="sk-screen sk-library">
      <header className="sk-screen-head">
        <h1>Library</h1>
        <div className="sk-subtabs" role="tablist" aria-label="Library">
          {LIBRARY_TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" className="sk-subtab" aria-selected={view === id}
              disabled={id === "liked" && !onLiked}
              onClick={(e) => { react("tab", e.currentTarget); if (id === "liked") onLiked?.(); else onNavigate(id); }}>
              {label}
            </button>
          ))}
        </div>
      </header>
      <section className="sk-panel sk-library-body" aria-label={view}>
        {view === "albums" && <AlbumGrid albums={c.albums} onOpen={c.handleSelectAlbum} onEndReached={c.albumPage.next} />}
        {view === "library" && <Songs c={c} />}
        {view === "downloads" && <Downloads c={c} />}
      </section>
    </div>
  );
});

function ListActions({ count, onPlayAll, shuffle, onShuffle }: { count: string; onPlayAll: () => void; shuffle: boolean; onShuffle: () => void }) {
  return (
    <div className="sk-list-actions">
      <span className="sk-kicker">{count}</span>
      <SkButton tone="primary" size="sm" onClick={onPlayAll} fx="play"><Play size={16} /> Play all</SkButton>
      <SkButton size="sm" className={shuffle ? "is-on" : ""} aria-pressed={shuffle} onClick={onShuffle} fx="press"><Shuffle size={16} /> Shuffle</SkButton>
    </div>
  );
}

function Songs({ c }: { c: AppViewsContext }) {
  return (
    <>
      <ListActions count={`${c.trackPage.total} songs`} onPlayAll={() => void c.handleLibraryPlayAll()}
        shuffle={c.libraryShuffle} onShuffle={() => void c.handleLibraryToggleShuffle()} />
      <TrackList rows={localRows(c.tracks)} currentId={c.playbackState.current_track?.id} playing={c.playbackState.is_playing}
        loadingId={c.loadingTrackId} onPlay={(row) => void c.handleLibraryRowPlay(row.id)} onEndReached={c.trackPage.next} label="Songs" menu={menuFrom(c.tracks, c)} />
    </>
  );
}

function Downloads({ c }: { c: AppViewsContext }) {
  const playback = c.kazeDownloadsPlayback;
  return (
    <>
      <ListActions count={`${c.downloadsPage.total} downloaded`} onPlayAll={() => void playback.handleLibraryPlayAll()}
        shuffle={playback.libraryShuffle} onShuffle={() => void playback.handleLibraryToggleShuffle()} />
      <TrackList rows={localRows(c.downloadsPage.items)} currentId={c.playbackState.current_track?.id} playing={c.playbackState.is_playing}
        loadingId={c.loadingTrackId} onPlay={(row) => void playback.handleLibraryRowPlay(row.id)} onEndReached={c.downloadsPage.next} label="Downloads" menu={menuFrom(c.downloadsPage.items, c)} />
    </>
  );
}
