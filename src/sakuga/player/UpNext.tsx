import { memo } from "react";
import { Trash2, X } from "lucide-react";
import type { QueueEntry } from "../../presentation/queuePresentation";
import type { Track } from "../../types";
import { WindowedList } from "../../presentation/WindowedList";
import { confirmAction } from "../../services/confirmDialog";
import { Cover, formatTime, pad2 } from "../parts";
import { react } from "../fx";

export type QueueActions = {
  onPlayIndex: (index: number) => void;
  onRemove: (trackId: string) => void;
  onClear: () => void;
};

/** Up Next is the queue (Figma "Up Next — queue actions"): play, remove and clear here; long queues are windowed. */
export const UpNext = memo(function UpNext({ entries, tracks, actions, compact = false }: {
  entries: QueueEntry[];
  tracks: Track[];
  actions: QueueActions;
  compact?: boolean;
}) {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  const clear = async (target: HTMLElement) => {
    const ok = await confirmAction({
      title: `Clear ${entries.length} ${entries.length === 1 ? "song" : "songs"} from Up Next?`,
      message: "The song playing now keeps playing.",
      confirmLabel: "Clear",
      cancelLabel: "Cancel",
    });
    if (!ok) return;
    react("press", target);
    actions.onClear();
  };
  const row = (entry: QueueEntry, i: number) => {
    const track = byId.get(entry.trackId);
    const title = entry.title || track?.title || "Unknown song";
    return (
      <div className={`sk-queue-item${i === 0 ? " is-next" : ""}`}>
        <button type="button" className="sk-queue-row" onClick={(e) => { react("queue", e.currentTarget); actions.onPlayIndex(entry.index); }}>
          <span className="sk-num">{pad2(i + 1)}</span>
          <Cover className="sk-cover--thumb" src={track?.cover_art_url} trackId={entry.trackId} />
          <span className="sk-queue-text">
            <strong>{title}</strong>
            <span>{entry.artist || track?.artist_name || "Unknown artist"}</span>
          </span>
          <span className="sk-time">{track ? formatTime(track.duration_secs) : ""}</span>
        </button>
        <button type="button" className="sk-icon-plain sk-queue-remove" aria-label={`Remove ${title} from Up Next`}
          onClick={(e) => { react("unlike", e.currentTarget); actions.onRemove(entry.trackId); }}>
          <X size={16} />
        </button>
      </div>
    );
  };
  return (
    <section className={`sk-panel sk-upnext${compact ? " sk-upnext--compact" : ""}`} aria-label="Up Next">
      <header className="sk-panel-head">
        <div className="sk-upnext-title">
          <h2>Up Next</h2>
          <span className="sk-kicker" lang="ja">次 · {entries.length} {entries.length === 1 ? "song" : "songs"}</span>
        </div>
        {entries.length > 0 && (
          <button type="button" className="sk-button sk-button--plain sk-button--sm" onClick={(e) => void clear(e.currentTarget)}>
            <Trash2 size={15} /> Clear
          </button>
        )}
      </header>
      {entries.length === 0 ? (
        <p className="sk-empty">Nothing queued. Play an album or start Flow.</p>
      ) : (
        <div className="sk-upnext-list">
          <WindowedList items={entries} renderItem={row} rowHeight={62} label="Up Next" fill />
        </div>
      )}
    </section>
  );
});
