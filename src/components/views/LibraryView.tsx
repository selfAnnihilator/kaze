import { PagingFeedback } from "../../presentation/PagingFeedback";
import React, { useState, useRef, useEffect } from "react";
import { List, RowComponentProps } from "react-window";
import { Pause, Play, Search, RotateCw, Shuffle, Heart, Check, Bookmark, BookmarkCheck, ListPlus,
} from "lucide-react";
import { Track } from "../../types";
import { DownloadButton } from "../DownloadButton";
import { useCanRate } from "../../services/ratingRule";

interface LibraryViewProps {
  tracks: Track[];
  total?: number;
  onEndReached?: () => void;
  loading?: boolean;
  pagingError?: string | null;
  onRetry?: () => void;
  currentTrackId?: string;
  isPlaying?: boolean;
  queuedTrackIds?: Set<string>;
  onPlayTrack: (trackId: string) => void;
  onPlayAll?: () => void;
  /** Whether the Downloads list (Play all) is the active playback source. */
  listState?: "idle" | "playing" | "paused";
  shuffleEnabled?: boolean;
  onToggleShuffle?: () => void;
  loadingTrackId?: string | null;
  onEnqueueTrack: (trackId: string) => void;
  onLikeTrack: (trackId: string) => void;
  onRemoveFeedback: (trackId: string) => void;
  /** Omitted for the Downloads list (Kaze watches its folder; no rescan needed). */
  onRescan?: () => void;
  /** Omitted for the Downloads list. */
  onSearch?: (query: string) => void;
  searchQuery?: string;
  /** Empty-state text, e.g. for the Downloads list. */
  emptyTitle?: string;
  emptyHint?: string;
  trackPlaylistMap?: Record<string, string[]>;
  likedTrackIds?: Set<string>;
  onOpenAddToPlaylistModal?: (track: Track) => void;
  /** Downloads list: each row shows its ✓ download control (click to remove). */
  downloadControls?: boolean;
}

const formatSeconds = (secs: number) => {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
};

const ROW_HEIGHT = 48;
const LIBRARY_GRID_BASE = "48px minmax(180px, 2fr) minmax(130px, 1.3fr) minmax(130px, 1.3fr) 84px 70px";
/** The actions column width comes from `--library-actions-width` (wider with the download button; see interfaces.css). */
const libraryGridColumns = (downloadControls?: boolean) => `${LIBRARY_GRID_BASE} var(--library-actions-width, ${downloadControls ? 156 : 120}px)`;

type LibraryRowProps = {
  tracks: Track[];
  currentTrackId?: string;
  isPlaying?: boolean;
  queuedTrackIds?: Set<string>;
  trackPlaylistMap?: Record<string, string[]>;
  likedTrackIds?: Set<string>;
  onPlayTrack: (trackId: string) => void;
  loadingTrackId?: string | null;
  onEnqueueTrack: (trackId: string) => void;
  onLikeTrack: (trackId: string) => void;
  onRemoveFeedback: (trackId: string) => void;
  onOpenAddToPlaylistModal?: (track: Track) => void;
  downloadControls?: boolean;
};

const LibraryRow = ({
  index,
  style,
  tracks,
  currentTrackId,
  isPlaying,
  queuedTrackIds,
  trackPlaylistMap,
  likedTrackIds,
  onPlayTrack,
  loadingTrackId,
  onEnqueueTrack,
  onLikeTrack,
  onRemoveFeedback,
  onOpenAddToPlaylistModal,
  downloadControls,
}: RowComponentProps<LibraryRowProps>): React.ReactElement | null => {
  const track = tracks[index];
  if (!track) return null;
  const isLiked =
    track.manual_like === 1 ||
    (likedTrackIds ? likedTrackIds.has(track.id) : false);
  const rateable = useCanRate(track) === true;
  const isEnqueued = queuedTrackIds ? queuedTrackIds.has(track.id) : false;
  const playlistIds = trackPlaylistMap?.[track.id] || [];
  const isInPlaylist = playlistIds.length > 0;
  const isLoading = loadingTrackId === track.id;

  return (
    <div
      style={{
        ...style,
        display: "grid",
        gridTemplateColumns: libraryGridColumns(downloadControls),
        columnGap: "var(--space-12)",
        alignItems: "center",
        padding: "0 var(--space-14)",
        fontSize: "var(--fs-14)",
        color: "var(--text-muted)",
        backgroundColor: isLoading ? "var(--accent-a12)" : undefined,
        borderBottom: "1px solid var(--border)",
        boxSizing: "border-box",
      }}
      className="track-row"
      onDoubleClick={() => onPlayTrack(track.id)}
    >
      <div style={{ textAlign: "center", color: "var(--text-dim)" }}>
        {index + 1}
      </div>
      <div
        className="primary"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-8)",
          overflow: "hidden",
        }}
      >
        <button
          className="player-icon-btn"
          aria-label={`${currentTrackId === track.id ? (isPlaying ? "Pause" : "Resume") : "Play"} ${track.title}`}
          onClick={() => onPlayTrack(track.id)}
          style={{ color: "var(--accent-light)", flexShrink: 0 }}
        >
          {isLoading ? (
            <RotateCw
              size={14}
              className="spin-animation"
              aria-label="Loading song"
            />
          ) : (
            currentTrackId === track.id && isPlaying ? <Pause size={14} /> : <Play size={14} />
          )}
        </button>
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {track.title}
        </span>
      </div>
      <div
        style={{
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {track.artist_name || "Unknown Artist"}
      </div>
      <div
        style={{
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {track.album_title || "Unknown Album"}
      </div>
      <div>
        <span
          className="badge"
          style={{
            backgroundColor: "var(--border)",
            color: "var(--text-muted)",
            fontSize: "var(--fs-12)",
            padding: "var(--space-2) var(--space-6)",
            borderRadius: "var(--radius-4)",
          }}
        >
          {track.format.toUpperCase()}
        </span>
      </div>
      <div style={{ textAlign: "right" }}>
        {formatSeconds(track.duration_secs)}
      </div>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "var(--space-8)" }}>
        {downloadControls && <DownloadButton trackId={track.id} title={track.title} compact />}
        <button
          className="player-icon-btn"
          title={
            isInPlaylist ? "In playlist (click to manage)" : "Add to playlist"
          }
          onClick={() =>
            onOpenAddToPlaylistModal && onOpenAddToPlaylistModal(track)
          }
          style={{
            color: isInPlaylist
              ? "var(--accent-secondary)"
              : "var(--text-muted)",
          }}
        >
          {isInPlaylist ? (
            <BookmarkCheck size={16} color="var(--accent-secondary)" />
          ) : (
            <Bookmark size={16} />
          )}
        </button>
        <button
          className="player-icon-btn"
          title={isEnqueued ? "Already in queue" : "Add to queue"}
          onClick={() => onEnqueueTrack(track.id)}
          style={{ color: isEnqueued ? "var(--success)" : "var(--text-muted)" }}
        >
          {isEnqueued ? <Check size={16} /> : <ListPlus size={16} />}
        </button>
        {/* Songs from the user's own folders take no like: keep the slot so rows line up. */}
        {!rateable ? <span className="player-icon-btn" aria-hidden="true" style={{ visibility: "hidden" }}><Heart size={16} /></span> : <button
          className="player-icon-btn"
          title={isLiked ? "Unlike track" : "Like track"}
          aria-label={isLiked ? "Unlike track" : "Like track"}
          onClick={(e) => {
            e.stopPropagation();
            if (isLiked) {
              onRemoveFeedback(track.id);
            } else {
              onLikeTrack(track.id);
            }
          }}
          style={{ color: isLiked ? "var(--danger)" : "var(--text-muted)" }}
        >
          <Heart size={16} fill={isLiked ? "var(--danger)" : "none"} />
        </button>}
      </div>
    </div>
  );
};

function useContainerDimensions(ref: React.RefObject<HTMLDivElement | null>) {
  const [dimensions, setDimensions] = useState({ width: 0, height: 500 });

  useEffect(() => {
    if (!ref.current) return;
    const update = () => {
      if (ref.current) {
        const rect = ref.current.getBoundingClientRect();
        if (rect.height > 0) {
          setDimensions({ width: rect.width, height: rect.height });
        }
      }
    };
    update();
    const observer = new ResizeObserver(() => update());
    observer.observe(ref.current);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [ref]);

  return dimensions;
}

export const LibraryView: React.FC<LibraryViewProps> = React.memo(
  ({
    tracks, total = tracks.length, onEndReached, loading, pagingError, onRetry,
    currentTrackId,
    isPlaying,
    queuedTrackIds,
    onPlayTrack,
    onPlayAll,
    listState = "idle",
    shuffleEnabled = false,
    onToggleShuffle,
    loadingTrackId,
    onEnqueueTrack,
    onLikeTrack,
    onRemoveFeedback,
    onRescan,
    onSearch,
    searchQuery = "",
    emptyTitle = "No tracks found in library",
    emptyHint = "Add music files to your configured folder and click Rescan.",
    trackPlaylistMap,
    likedTrackIds,
    onOpenAddToPlaylistModal,
    downloadControls,
  }) => {
    const [searchTerm, setSearchTerm] = useState(searchQuery);
    const debounceTimerRef = useRef<any>(null);
    const listContainerRef = useRef<HTMLDivElement | null>(null);
    const { height: containerHeight } =
      useContainerDimensions(listContainerRef);

    useEffect(() => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      setSearchTerm(searchQuery);
    }, [searchQuery]);

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      setSearchTerm(val);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        onSearch?.(val);
      }, 200);
    };

    useEffect(() => {
      return () => {
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      };
    }, []);

    return (
      <div
        className="library-view" aria-busy={loading} data-download-controls={downloadControls ? "true" : undefined}
        style={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          minHeight: 0,
        }}
      >
        <div className="view-header" style={{ flexShrink: 0 }}>
          <div style={{ display: "flex", gap: "var(--space-8)", alignItems: "center" }}>
            <button
              className="btn btn-primary"
              onClick={onPlayAll}
              disabled={!onPlayAll || (total === 0 && listState === "idle")}
              title={listState === "playing" ? "Pause" : listState === "paused" ? "Resume" : "Play all tracks in order"}
              style={{ display: "flex", alignItems: "center", gap: "var(--space-6)" }}
            >
              {listState === "playing" ? <Pause size={16} /> : <Play size={16} />}
              {listState === "playing" ? "Pause" : listState === "paused" ? "Resume" : "Play all"}
            </button>
            <button
              className={shuffleEnabled ? "btn btn-primary" : "btn btn-secondary"}
              onClick={onToggleShuffle}
              disabled={!onToggleShuffle}
              aria-pressed={shuffleEnabled}
              aria-label={shuffleEnabled ? "Shuffle on" : "Shuffle off"}
              title={shuffleEnabled ? "Shuffle on (applies after the current song)" : "Shuffle off"}
              style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "var(--space-8)", aspectRatio: "1 / 1" }}
            >
              <Shuffle size={16} />
            </button>
          </div>

          <div style={{ display: "flex", gap: "var(--space-12)", alignItems: "center" }}>
            {onSearch && <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--space-8)",
                backgroundColor: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-8)",
                padding: "var(--space-6) var(--space-12)",
                width: "260px",
              }}
            >
              <Search size={16} color="var(--text-dim)" />
              <input
                type="text"
                placeholder="Search title, artist, album..."
                value={searchTerm}
                onChange={handleSearchChange}
                style={{
                  background: "none",
                  border: "none",
                  outline: "none",
                  color: "var(--text-main)",
                  fontSize: "var(--fs-14)",
                  width: "100%",
                }}
              />
            </div>}

            {onRescan && <button
              className="btn btn-secondary"
              onClick={onRescan}
              title="Rescan library for new files"
            >
              <RotateCw size={16} />
            </button>}
          </div>
        </div>

        {/* Background refreshes keep the rows on screen: no loading line, no jump. */}
        <PagingFeedback loading={loading && tracks.length === 0} error={pagingError} onRetry={onRetry} />
        {tracks.length === 0 && !loading && !pagingError ? (
          <div
            style={{
              textAlign: "center",
              padding: "var(--space-60) 0",
              color: "var(--text-dim)",
            }}
          >
            <p style={{ fontSize: "var(--fs-18)", marginBottom: "var(--space-8)" }}>
              {emptyTitle}
            </p>
            <p style={{ fontSize: "var(--fs-14)" }}>
              {emptyHint}
            </p>
          </div>
        ) : (
          <div
            ref={listContainerRef}
            style={{
              flex: 1,
              minHeight: "400px",
              display: "flex",
              flexDirection: "column",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-8)",
              backgroundColor: "var(--bg-main)",
              overflow: "hidden",
            }}
          >
            {/* Virtualized List Header */}
            <div
              className="library-list-header"
              style={{
                display: "grid",
                gridTemplateColumns: libraryGridColumns(downloadControls),
                columnGap: "var(--space-12)",
                padding: "var(--space-10) var(--space-14)",
                color: "var(--text-dim)",
                fontSize: "var(--fs-13)",
                fontWeight: "var(--weight-semibold)",
                borderBottom: "1px solid var(--border)",
                textTransform: "uppercase",
                backgroundColor: "var(--bg-card)",
                alignItems: "center",
                flexShrink: 0,
              }}
            >
              <div style={{ textAlign: "center" }}>#</div>
              <div>Title</div>
              <div>Artist</div>
              <div>Album</div>
              <div>Format</div>
              <div style={{ textAlign: "right" }}>Duration</div>
              <div style={{ textAlign: "center" }}>Actions</div>
            </div>

            {/* Virtualized Body */}
            <div style={{ flex: 1, minHeight: 0 }}>
              <List<LibraryRowProps>
                key={searchQuery}
                rowCount={tracks.length}
                onRowsRendered={({ stopIndex }) => { if (stopIndex >= tracks.length - 20) onEndReached?.(); }}
                rowHeight={ROW_HEIGHT}
                rowComponent={LibraryRow}
                rowProps={{
                  tracks,
                  currentTrackId,
                  isPlaying,
                  queuedTrackIds,
                  trackPlaylistMap,
                  likedTrackIds,
                  onPlayTrack,
                  loadingTrackId,
                  onEnqueueTrack,
                  onLikeTrack,
                  onRemoveFeedback,
                  onOpenAddToPlaylistModal,
                  downloadControls,
                }}
                style={{
                  height: Math.max(200, containerHeight - 42),
                  width: "100%",
                }}
                overscanCount={8}
              />
            </div>
          </div>
        )}
      </div>
    );
  },
);
