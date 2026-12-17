import { memo } from "react";
import { AudioLines, Heart } from "lucide-react";
import { WindowedList } from "../presentation/WindowedList";
import { formatTime, pad2 } from "./parts";
import { react } from "./fx";
import { SongMenuButton } from "./menu/SongMenu";
import { Skeleton } from "./loaders";
import type { SongTarget } from "./menu/songMenuStore";

export type SongRow = {
  id: string;
  title: string;
  artist: string;
  duration: number;
  /** Undefined hides the heart (local songs are never rated). */
  liked?: boolean;
};

/** The track list with ink rules; the playing row is raised in lavender. Always windowed. */
export const TrackList = memo(function TrackList({ rows, currentId, playing, loadingId, loading = false, onPlay, onToggleLike, onEndReached, menu, label = "Tracks" }: {
  rows: SongRow[];
  currentId?: string;
  playing: boolean;
  loadingId?: string | null;
  /** The list itself is still loading: show the ink-sketch skeleton instead of "No songs". */
  loading?: boolean;
  onPlay: (row: SongRow, index: number) => void;
  onToggleLike?: (row: SongRow) => void;
  onEndReached?: () => void;
  /** The ⋯ menu target for a row; rows without one show no menu. */
  menu?: (row: SongRow) => SongTarget | null;
  label?: string;
}) {
  const showLike = !!onToggleLike && rows.some((r) => r.liked !== undefined);
  const row = (song: SongRow, index: number) => {
    const current = song.id === currentId;
    const target = menu?.(song);
    return (
      <div className={`sk-track${current ? " is-current" : ""}${song.id === loadingId ? " is-loading" : ""}`} role="row">
        <button type="button" className="sk-track-main" aria-label={`Play ${song.title}`}
          onClick={(e) => { react("press", e.currentTarget.parentElement); onPlay(song, index); }}>
          <span className="sk-num">{current && playing ? <AudioLines size={20} aria-label="Playing" /> : pad2(index + 1)}</span>
          <span className="sk-track-text">
            <strong>{song.title}</strong>
            <span>{song.artist}</span>
          </span>
        </button>
        {showLike && (
          <span className="sk-track-like">
            {song.liked !== undefined && (
              <button type="button" className={`sk-heart${song.liked ? " is-on" : ""}`} aria-pressed={song.liked}
                aria-label={song.liked ? `Unlike ${song.title}` : `Like ${song.title}`}
                onClick={(e) => { react(song.liked ? "unlike" : "like", e.currentTarget); onToggleLike?.(song); }}>
                <Heart size={18} fill={song.liked ? "currentColor" : "none"} />
              </button>
            )}
          </span>
        )}
        {menu && <span className="sk-track-more">{target && <SongMenuButton song={target} />}</span>}
        <span className="sk-time">{formatTime(song.duration)}</span>
      </div>
    );
  };
  return (
    <div className="sk-tracklist" role="table" aria-label={label}>
      <div className="sk-tracklist-head" role="row">
        <span>#</span><span>TITLE</span>{showLike && <span>LIKE</span>}{menu && <span aria-hidden="true" />}<span>TIME</span>
      </div>
      {rows.length > 0 ? (
        <div className="sk-tracklist-body">
          <WindowedList items={rows} renderItem={row} rowHeight={60} label={label} fill onEndReached={onEndReached} />
        </div>
      ) : <EmptyList loading={loading} label={label} />}
    </div>
  );
});

/** No rows yet: the ink-sketch skeleton while the list loads, otherwise a plain note. */
function EmptyList({ loading, label }: { loading: boolean; label: string }) {
  return loading ? <Skeleton label={`Loading ${label}`} /> : <p className="sk-empty">No songs here yet.</p>;
}
