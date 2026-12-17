import { memo } from "react";
import { ListMusic, Maximize2, MicVocal } from "lucide-react";
import type { NowPlayingBarProps } from "../../components/NowPlayingBar";
import { Cover, HeroTexture, SkButton } from "../parts";
import { BeatSfx } from "../player/BeatSfx";
import { isOnlineTrack } from "../../trackKind";
import { SeekBar } from "../player/SeekBar";
import { LikeButton, Transport, Volume } from "../player/Transport";

/** Home: the big inked cover panel and the player column (Figma "Home — Now Playing"). */
export const HomeStage = memo(function HomeStage({ p, onOpenOrigin, onFullscreen }: {
  p: NowPlayingBarProps; onOpenOrigin?: () => void; onFullscreen: () => void;
}) {
  const track = p.currentTrack;
  const state = p.playbackState;
  const status = p.isLoading ? "LOADING" : state.is_playing ? "NOW PLAYING" : track ? "PAUSED" : "READY";
  return (
    <div className="sk-home">
      <section className={`sk-panel sk-hero sk-beat-host${state.is_playing ? " is-playing" : ""}`} aria-label="Cover">
        <HeroTexture />
        <span className="sk-chip"><span className="sk-dot" aria-hidden="true" />{status}</span>
        <div className="sk-hero-cover">
          <Cover className="sk-cover--hero" src={p.coverArtUrl || track?.cover_art_url} trackId={track?.id} alt={track?.title} />
        </div>
        <BeatSfx trackId={track?.id} online={isOnlineTrack(track)} playing={state.is_playing} />
      </section>
      <section className="sk-player" aria-label="Player" aria-live="polite">
        <div className="sk-title-block">
          <span className="sk-kicker">
            {state.current_queue_index != null && track ? `TRACK ${String(state.current_queue_index + 1).padStart(2, "0")}` : "KAZE"}
            {p.originName ? ` · ${p.originName}` : ""}
          </span>
          <h1>{track?.title || "Pick something to play"}</h1>
          <p>
            <strong>{track?.artist_name || (track ? "Unknown Artist" : "Your library is ready")}</strong>
            {track?.album_title && <><span className="sk-sep" aria-hidden="true" />{track.album_title}</>}
          </p>
        </div>
        <SeekBar canSeek={state.can_seek !== false && !!track} buffering={p.isLoading} onSeek={p.onSeek} />
        <Transport p={p} />
        <div className="sk-player-secondary">
          <LikeButton p={p} />
          {onOpenOrigin && (
            <SkButton size="sm" onClick={onOpenOrigin} fx="press"><ListMusic size={16} /> Playing from</SkButton>
          )}
          <SkButton size="sm" icon aria-label="Lyrics" disabled={!track} onClick={p.onToggleLyrics} fx="toggle"><MicVocal size={16} /></SkButton>
          <SkButton size="sm" icon aria-label="Full screen" onClick={onFullscreen} fx="press"><Maximize2 size={16} /></SkButton>
          <Volume p={p} />
        </div>
      </section>
    </div>
  );
});
