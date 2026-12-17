import { memo, type CSSProperties } from "react";
import { Heart, ListPlus, Pause, Play, Repeat, Repeat1, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import type { NowPlayingBarProps } from "../../components/NowPlayingBar";
import { SkButton } from "../parts";
import { react } from "../fx";
import { useNowPlayingLike } from "./useNowPlayingLike";
import { PlayTicks } from "../loaders";

const REPEAT_LABEL = { off: "Repeat off", all: "Repeat all", one: "Repeat one" } as const;

/** Previous, play/pause, next and repeat: the same Rust actions as every player. */
export const Transport = memo(function Transport({ p, size = "lg" }: { p: NowPlayingBarProps; size?: "md" | "lg" }) {
  const state = p.playbackState;
  const playing = state.is_playing;
  const iconSize = size === "lg" ? 22 : 18;
  return (
    <div className={`sk-transport sk-transport--${size}`}>
      <SkButton icon size={size === "lg" ? "md" : "sm"} aria-label={REPEAT_LABEL[state.repeat_mode]} aria-pressed={state.repeat_mode !== "off"}
        className={state.repeat_mode !== "off" ? "is-on" : ""} onClick={p.onToggleRepeat} fx="press">
        {state.repeat_mode === "one" ? <Repeat1 size={iconSize - 2} /> : <Repeat size={iconSize - 2} />}
      </SkButton>
      <SkButton icon size={size} aria-label="Previous" onClick={p.onPrevious} fx="skip"><SkipBack size={iconSize} /></SkButton>
      <span className="sk-play-wrap">
      <SkButton
        icon tone="primary" size={size === "lg" ? "xl" : "lg"}
        className={`sk-play${p.isLoading ? " is-loading" : ""}`}
        aria-label={p.isLoading ? "Loading song" : playing ? "Pause" : "Play"}
        disabled={!p.currentTrack}
        onClick={(e) => { const el = e.currentTarget; p.onPlayPause(); react(playing ? "pause" : "play", el); }}
      >
        {playing ? <Pause size={iconSize + 10} /> : <Play size={iconSize + 10} />}
      </SkButton>
      {p.isLoading && <PlayTicks />}
      </span>
      <SkButton icon size={size} aria-label="Next" onClick={p.onNext} fx="skip"><SkipForward size={iconSize} /></SkButton>
      {p.onOpenAddToPlaylist && (
        <SkButton icon size={size === "lg" ? "md" : "sm"} aria-label="Add to playlist" disabled={!p.currentTrack} fx="press"
          onClick={() => p.currentTrack && p.onOpenAddToPlaylist?.({ id: p.currentTrack.id, title: p.currentTrack.title, artist: p.currentTrack.artist_name, album: p.currentTrack.album_title, cover_art_url: p.coverArtUrl || p.currentTrack.cover_art_url })}>
          <ListPlus size={iconSize - 2} />
        </SkButton>
      )}
    </div>
  );
});

/** The pink heart. Hidden for local songs, which are never rated. */
export const LikeButton = memo(function LikeButton({ p, label = true }: { p: NowPlayingBarProps; label?: boolean }) {
  const { liked, rateable, toggle } = useNowPlayingLike(p);
  if (!rateable) return null;
  return (
    <button type="button" className={`sk-like${liked ? " is-on" : ""}${label ? "" : " sk-like--icon"}`} aria-pressed={liked}
      aria-label={liked ? "Unlike" : "Like"}
      onClick={(e) => { const el = e.currentTarget; toggle(); react(liked ? "unlike" : "like", el); }}>
      <Heart size={18} fill={liked ? "currentColor" : "none"} />
      {label && <span>{liked ? "Liked" : "Like"}</span>}
    </button>
  );
});

export const Volume = memo(function Volume({ p }: { p: NowPlayingBarProps }) {
  const s = p.playbackState;
  const value = s.is_muted ? 0 : s.volume;
  return (
    <div className="sk-volume">
      <button type="button" className="sk-icon-plain" aria-label={s.is_muted ? "Unmute" : "Mute"} onClick={p.onToggleMute}>
        {s.is_muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
      </button>
      <input type="range" className="sk-range" aria-label="Volume" min={0} max={1} step={0.01} value={value}
        style={{ "--sk-fill": `${Math.round(value * 100)}%` } as CSSProperties}
        onChange={(e) => p.onVolumeChange(parseFloat(e.target.value))} />
    </div>
  );
});
