import { memo, useEffect, useState } from "react";
import { MicVocal, Minimize2 } from "lucide-react";
import type { NowPlayingBarProps } from "../../components/NowPlayingBar";
import type { PlaybackArtworkTrack } from "../../presentation/queuePresentation";
import { Cover, HeroTexture, SkButton } from "../parts";
import { BeatSfx } from "./BeatSfx";
import { isOnlineTrack } from "../../trackKind";
import { SeekBar } from "./SeekBar";
import { LikeButton, Transport } from "./Transport";
import { LyricsPanel } from "./LyricsPanel";

/** The full-screen player (Figma "Full-screen player"): huge cover, big title, controls; lyrics swap in on the right. */
export const FullscreenPlayer = memo(function FullscreenPlayer({ p, next, onExit }: {
  p: NowPlayingBarProps; next?: PlaybackArtworkTrack; onExit: () => void;
}) {
  const [lyrics, setLyrics] = useState(false);
  const track = p.currentTrack;
  const state = p.playbackState;
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onExit(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onExit]);
  return (
    <div className="sk-fullscreen" role="dialog" aria-modal="true" aria-label="Full-screen player">
      <HeroTexture />
      <div className="sk-fullscreen-tools">
        <SkButton size="sm" onClick={onExit} fx="press"><Minimize2 size={16} /> Exit full screen</SkButton>
        <SkButton size="sm" className={lyrics ? "is-on" : ""} aria-pressed={lyrics} onClick={() => setLyrics(!lyrics)} fx="toggle"><MicVocal size={16} /> Lyrics</SkButton>
      </div>
      <div className={`sk-fullscreen-cover sk-beat-host${state.is_playing ? " is-playing" : ""}`}>
        <Cover className="sk-cover--hero" src={p.coverArtUrl || track?.cover_art_url} trackId={track?.id} alt={track?.title} />
        <BeatSfx trackId={track?.id} online={isOnlineTrack(track)} playing={state.is_playing} />
      </div>
      {lyrics ? (
        <LyricsPanel track={track} cover={p.coverArtUrl} onSeek={p.onSeek} onClose={() => setLyrics(false)} />
      ) : (
        <section className="sk-fullscreen-info" aria-label="Player" aria-live="polite">
          <span className="sk-kicker">
            {state.is_playing ? "NOW PLAYING" : "PAUSED"}
            {state.current_queue_index != null && track ? ` · TRACK ${String(state.current_queue_index + 1).padStart(2, "0")}` : ""}
          </span>
          <h1>{track?.title || "Nothing playing"}</h1>
          <p>{[track?.artist_name, track?.album_title].filter(Boolean).join("  •  ")}</p>
          <SeekBar canSeek={state.can_seek !== false && !!track} buffering={p.isLoading} onSeek={p.onSeek} />
          <div className="sk-fullscreen-transport"><Transport p={p} size="lg" /><LikeButton p={p} label={false} /></div>
          {next && (
            <div className="sk-panel sk-fullscreen-next">
              <span className="sk-kicker">NEXT</span>
              <Cover className="sk-cover--thumb" src={next.cover_art_url} trackId={next.id} alt="" />
              <span className="sk-track-text"><strong>{next.title}</strong><span>{next.artist_name || ""}</span></span>
            </div>
          )}
        </section>
      )}
    </div>
  );
});
