import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { DiscoveryRecommendation } from "../../types";
import { WindowedList } from "../../presentation/WindowedList";
import { Cover, formatTime, pad2 } from "../parts";
import { react } from "../fx";
import { SongMenuButton } from "../menu/SongMenu";
import { recTarget } from "../menu/targets";
import { isOwned } from "./searchModel";
import { Skeleton } from "../loaders";

export const recId = (r: DiscoveryRecommendation) => r.external_track_id || `${r.provider}:${r.provider_id}`;

/** A windowed panel of online songs: play on click, + to queue, ⋯ menu. Owned songs carry an IN LIBRARY tag. */
export function RecList({ c, title, items, loading, empty, kana, aside, start = 0 }: {
  c: AppViewsContext; title: string; items: DiscoveryRecommendation[]; loading: boolean; empty: string;
  kana?: string; aside?: ReactNode; start?: number;
}) {
  const current = c.playbackState.current_track?.id;
  const row = (rec: DiscoveryRecommendation, index: number) => {
    const id = recId(rec);
    const queued = c.queuedTrackIds.has(id);
    return (
      <div className={`sk-rec${current === id ? " is-current" : ""}`}>
        <button type="button" className="sk-rec-main" onClick={(e) => { react("play", e.currentTarget.querySelector(".sk-cover")); void c.handlePlayOnlineTrack(rec); }}>
          <span className="sk-num">{pad2(start + index + 1)}</span>
          <Cover className="sk-cover--thumb" src={rec.cover_art_url} />
          <span className="sk-track-text">
            <strong>{rec.title}{isOwned(rec) && <em className="sk-owned">In library</em>}</strong>
            <span>{rec.artist}{rec.duration_secs ? ` · ${formatTime(rec.duration_secs)}` : ""}</span>
          </span>
        </button>
        <button type="button" className="sk-icon-plain" aria-label={queued ? `${rec.title} is queued` : `Queue ${rec.title}`} disabled={queued}
          onClick={(e) => { react("queue", e.currentTarget); void c.handleEnqueueRecommendation(rec); }}>
          <Plus size={18} />
        </button>
        <SongMenuButton song={recTarget(rec)} />
      </div>
    );
  };
  return (
    <section className="sk-panel sk-rec-panel" aria-label={title}>
      <header className="sk-panel-head sk-panel-head--rule"><h2>{title}{kana && <span className="sk-kana">{kana}</span>}</h2>{aside}</header>
      {loading && items.length === 0 ? <Skeleton label={`Loading ${title}`} />
        : items.length === 0 ? <p className="sk-empty">{empty}</p>
        : <div className="sk-rec-body"><WindowedList items={items} renderItem={row} rowHeight={64} label={title} fill /></div>}
    </section>
  );
}
