import { memo } from "react";
import { ChevronDown, Ellipsis, ListOrdered, MicVocal, Trash2, Wind, X } from "lucide-react";
import type { NowPlayingBarProps } from "../../components/NowPlayingBar";
import type { QueueEntry } from "../../presentation/queuePresentation";
import type { Track } from "../../types";
import { WindowedList } from "../../presentation/WindowedList";
import { confirmAction } from "../../services/confirmDialog";
import { isOnlineTrack } from "../../trackKind";
import { Cover, formatTime, HeroTexture, pad2, SkButton } from "../parts";
import { react } from "../fx";
import { BeatSfx } from "../player/BeatSfx";
import { SeekBar } from "../player/SeekBar";
import { LikeButton, Transport } from "../player/Transport";
import type { QueueActions } from "../player/UpNext";
import type { FlowProps } from "../SideColumn";
import { PhoneSheet } from "./PhoneSheet";

/** The full-screen player (Figma E1): big cover, title, seek, transport, and doors to lyrics, Up Next and Flow. */
export const PhonePlayer = memo(function PhonePlayer({ p, flow, onClose, onUpNext, onLyrics, onMore }: {
  p: NowPlayingBarProps; flow: FlowProps; onClose: () => void; onUpNext: () => void; onLyrics: () => void;
  onMore: (anchor: HTMLElement) => void;
}) {
  const track = p.currentTrack;
  const state = p.playbackState;
  return (
    <section className="skp-player" role="dialog" aria-modal="true" aria-label="Player">
      <HeroTexture />
      <header className="skp-topbar skp-topbar--page">
        <button type="button" className="sk-button sk-button--plain sk-button--sm sk-button--icon" aria-label="Close player" onClick={onClose}><ChevronDown size={20} /></button>
        <span className="skp-origin"><span className="sk-kicker">PLAYING FROM</span><strong>{p.originName || "Your queue"}</strong></span>
        <button type="button" className="sk-button sk-button--plain sk-button--sm sk-button--icon" aria-label="More for this song" disabled={!track}
          onClick={(e) => onMore(e.currentTarget)}><Ellipsis size={18} /></button>
      </header>
      <div className={`skp-player-art sk-beat-host${state.is_playing ? " is-playing" : ""}`}>
        <Cover className="sk-cover--hero" src={p.coverArtUrl || track?.cover_art_url} trackId={track?.id} alt={track?.title} />
        <BeatSfx trackId={track?.id} online={isOnlineTrack(track)} playing={state.is_playing} />
      </div>
      <div className="skp-player-title">
        <span className="sk-track-text">
          <span className="sk-kicker">{state.current_queue_index != null && track ? `TRACK ${pad2(state.current_queue_index + 1)}` : "KAZE"}</span>
          <strong>{track?.title || "Nothing playing"}</strong>
          <span>{[track?.artist_name, track?.album_title].filter(Boolean).join(" · ")}</span>
        </span>
        <LikeButton p={p} label={false} />
      </div>
      <SeekBar canSeek={state.can_seek !== false && !!track} buffering={p.isLoading} onSeek={p.onSeek} />
      <Transport p={p} />
      <div className="skp-player-extras">
        <SkButton size="sm" disabled={!track} onClick={onLyrics} fx="toggle"><MicVocal size={15} /> Lyrics</SkButton>
        <SkButton size="sm" onClick={onUpNext} fx="press"><ListOrdered size={15} /> Up Next</SkButton>
        <SkButton size="sm" tone={flow.active ? "accent" : "plain"} disabled={flow.pending} aria-pressed={flow.active} onClick={flow.onToggleFlow} fx="select">
          <Wind size={15} /> {flow.active ? "Flow on" : "Flow"}
        </SkButton>
      </div>
    </section>
  );
});

/** Up Next as a sheet (Figma E2): play a song from it, remove one, or clear them all. */
export const UpNextSheet = memo(function UpNextSheet({ entries, tracks, actions, currentId, onClose }: {
  entries: QueueEntry[]; tracks: Track[]; actions: QueueActions; currentId?: string; onClose: () => void;
}) {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  const clear = async (target: HTMLElement) => {
    const ok = await confirmAction({
      title: `Clear ${entries.length} ${entries.length === 1 ? "song" : "songs"} from Up Next?`,
      message: "The song playing now keeps playing.", confirmLabel: "Clear", cancelLabel: "Cancel",
    });
    if (!ok) return;
    react("press", target);
    actions.onClear();
  };
  const row = (entry: QueueEntry, i: number) => {
    const track = byId.get(entry.trackId);
    const title = entry.title || track?.title || "Unknown song";
    return (
      <div className={`skp-row skp-queue-row${entry.trackId === currentId ? " is-current" : ""}`}>
        <button type="button" className="skp-row-main" onClick={(e) => { react("queue", e.currentTarget); actions.onPlayIndex(entry.index); }}>
          <span className="sk-num">{pad2(i + 1)}</span>
          <Cover className="sk-cover--thumb" src={track?.cover_art_url} trackId={entry.trackId} />
          <span className="sk-track-text"><strong>{title}</strong><span>{entry.artist || track?.artist_name || "Unknown artist"}</span></span>
          <span className="sk-time">{track ? formatTime(track.duration_secs) : ""}</span>
        </button>
        <button type="button" className="sk-icon-plain" aria-label={`Remove ${title} from Up Next`}
          onClick={(e) => { react("unlike", e.currentTarget); actions.onRemove(entry.trackId); }}><X size={16} /></button>
      </div>
    );
  };
  return (
    <PhoneSheet label="Up Next" onClose={onClose} className="skp-upnext">
      <header className="skp-sheet-head">
        <h2>Up Next</h2>
        <span className="sk-kicker" lang="ja">次 · {entries.length} {entries.length === 1 ? "song" : "songs"}</span>
        {entries.length > 0 && <SkButton size="sm" onClick={(e) => void clear(e.currentTarget)}><Trash2 size={15} /> Clear</SkButton>}
      </header>
      {entries.length === 0 ? <p className="sk-empty">Nothing queued. Play an album or start Flow.</p> : (
        <div className="skp-sheet-list"><WindowedList items={entries} renderItem={row} rowHeight={62} label="Up Next" fill /></div>
      )}
    </PhoneSheet>
  );
});
