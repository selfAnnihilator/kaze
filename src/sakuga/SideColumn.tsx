import { memo } from "react";
import type { NowPlayingBarProps } from "../components/NowPlayingBar";
import type { QueueEntry } from "../presentation/queuePresentation";
import type { Track } from "../types";
import { Cover } from "./parts";
import { SeekBar } from "./player/SeekBar";
import { LikeButton, Transport } from "./player/Transport";
import { UpNext, type QueueActions } from "./player/UpNext";
import { FlowDial } from "./player/FlowDial";

export type FlowProps = {
  value: number;
  onChange: (familiar: number) => void;
  active: boolean;
  pending: boolean;
  onToggleFlow: () => void;
};

/** The persistent right column: a mini player away from Home, Up Next, and Flow. */
export const SideColumn = memo(function SideColumn({ p, mini, entries, tracks, queue, flow, onOpenNowPlaying }: {
  p: NowPlayingBarProps;
  mini: boolean;
  entries: QueueEntry[];
  tracks: Track[];
  queue: QueueActions;
  flow: FlowProps;
  onOpenNowPlaying: () => void;
}) {
  return (
    <aside className="sk-side" aria-label="Player and queue">
      {mini && <MiniPlayer p={p} onOpenNowPlaying={onOpenNowPlaying} />}
      <UpNext entries={entries} tracks={tracks} actions={queue} compact={mini} />
      {!mini && <section className="sk-panel" aria-label="Flow"><FlowDial {...flow} /></section>}
    </aside>
  );
});

const MiniPlayer = memo(function MiniPlayer({ p, onOpenNowPlaying }: { p: NowPlayingBarProps; onOpenNowPlaying: () => void }) {
  const track = p.currentTrack;
  return (
    <section className="sk-panel sk-mini" aria-label="Now playing">
      <div className="sk-mini-identity">
        <button type="button" className="sk-mini-cover" aria-label="Open Now Playing" onClick={onOpenNowPlaying}>
          <Cover className="sk-cover--mini" src={p.coverArtUrl || track?.cover_art_url} trackId={track?.id} alt={track?.title} />
        </button>
        <div className="sk-mini-text">
          <strong>{track?.title || "Nothing playing"}</strong>
          <span>{track?.artist_name || (track ? "Unknown Artist" : "Pick a song")}</span>
        </div>
        <LikeButton p={p} label={false} />
      </div>
      <SeekBar canSeek={p.playbackState.can_seek !== false && !!track} buffering={p.isLoading} onSeek={p.onSeek} />
      <Transport p={p} size="md" />
    </section>
  );
});
