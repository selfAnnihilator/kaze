import { memo, type ReactNode } from "react";
import { Play, Shuffle } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { Track } from "../../types";
import type { ViewType } from "../../viewTypes";
import { AlbumGrid } from "../AlbumGrid";
import { TrackList, type SongRow } from "../TrackList";
import { SkButton } from "../parts";
import { react } from "../fx";
import { trackTarget } from "../menu/targets";
import { localRows } from "../screens/LibraryScreen";
import { PHONE_CARD_MIN, PHONE_CARD_ROW } from "./PhoneCards";

const TABS: readonly [ViewType | "liked", string][] = [["library", "Songs"], ["albums", "Albums"], ["downloads", "Downloads"], ["liked", "Liked"]];

const menuFrom = (tracks: Track[], c: AppViewsContext) => {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  return (row: SongRow) => { const t = byId.get(row.id); return t ? trackTarget(t, c.albums) : null; };
};

/** Library (Figma D1): your songs, albums, Kaze downloads, and a door to Liked. */
export const PhoneLibrary = memo(function PhoneLibrary({ c, top, onNavigate, onLiked }: {
  c: AppViewsContext; top: ReactNode; onNavigate: (view: ViewType) => void; onLiked?: () => void;
}) {
  const view = c.currentView === "albums" || c.currentView === "downloads" ? c.currentView : "library";
  return (
    <div className="skp-page">
      {top}
      <div className="skp-chips" role="tablist" aria-label="Library">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" className="sk-pick" aria-selected={view === id} aria-pressed={view === id}
            disabled={id === "liked" && !onLiked}
            onClick={(e) => { react("tab", e.currentTarget); if (id === "liked") onLiked?.(); else onNavigate(id); }}>{label}</button>
        ))}
      </div>
      <div className="skp-fill">
        {view === "albums" && <AlbumGrid albums={c.albums} onOpen={c.handleSelectAlbum} onEndReached={c.albumPage.next} min={PHONE_CARD_MIN} rowHeight={PHONE_CARD_ROW} />}
        {view === "library" && <Songs c={c} />}
        {view === "downloads" && <Downloads c={c} />}
      </div>
    </div>
  );
});

/** Play all and Shuffle above a list, with its count. */
export function ListActions({ count, onPlayAll, shuffle, onShuffle }: { count: string; onPlayAll: () => void; shuffle: boolean; onShuffle: () => void }) {
  return (
    <div className="skp-list-actions">
      <SkButton tone="primary" size="sm" onClick={onPlayAll} fx="play"><Play size={15} /> Play all</SkButton>
      <SkButton size="sm" className={shuffle ? "is-on" : ""} aria-pressed={shuffle} onClick={onShuffle} fx="press"><Shuffle size={15} /> Shuffle</SkButton>
      <span className="sk-note">{count}</span>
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
