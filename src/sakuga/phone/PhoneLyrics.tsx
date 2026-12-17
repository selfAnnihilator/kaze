import { memo, useCallback } from "react";
import { ChevronDown } from "lucide-react";
import type { NowPlayingBarProps } from "../../components/NowPlayingBar";
import type { LyricLine } from "../../types";
import { useLyrics } from "../../presentation/mobile/lyrics/useLyrics";
import { findActiveLine } from "../../components/views/LyricsView";
import { usePlaybackSelector } from "../../services/playbackProgress";
import { Cover, Sfx } from "../parts";
import { SeekBar } from "../player/SeekBar";
import { Transport } from "../player/Transport";

const BEFORE = 2;
const AFTER = 6;

/** Lyrics (Figma E3): the current line big with a pink marker; tap a line to jump there. */
export const PhoneLyrics = memo(function PhoneLyrics({ p, onClose }: { p: NowPlayingBarProps; onClose: () => void }) {
  const track = p.currentTrack;
  const lyrics = useLyrics(track);
  return (
    <section className="skp-player skp-lyrics" role="dialog" aria-modal="true" aria-label="Lyrics">
      <header className="skp-topbar skp-topbar--page">
        <button type="button" className="sk-button sk-button--plain sk-button--sm sk-button--icon" aria-label="Close lyrics" onClick={onClose}><ChevronDown size={20} /></button>
        <span className="skp-lyrics-song">
          <Cover className="sk-cover--thumb" src={p.coverArtUrl || track?.cover_art_url} trackId={track?.id} alt="" />
          <span className="sk-track-text"><strong>{track?.title || "Nothing playing"}</strong><span>{track?.artist_name || ""}</span></span>
        </span>
        <span className="skp-topbar-slot">{lyrics.synced.length > 0 && <span className="sk-chip">SYNCED</span>}</span>
      </header>
      <div className="skp-lyrics-body">
        {lyrics.synced.length ? <SyncedLines lines={lyrics.synced} onSeek={p.onSeek} />
          : lyrics.plain.length ? <div className="skp-lyrics-plain">{lyrics.plain.map((l, i) => <p key={i}>{l}</p>)}</div>
          : <p className="sk-empty">{emptyNote(lyrics, !!track)}</p>}
        <Sfx word="ジャーン" className="skp-lyrics-sfx" />
      </div>
      <div className="sk-panel skp-lyrics-deck">
        <SeekBar canSeek={p.playbackState.can_seek !== false && !!track} buffering={p.isLoading} onSeek={p.onSeek} />
        <Transport p={p} size="md" />
      </div>
    </section>
  );
});

function emptyNote(lyrics: ReturnType<typeof useLyrics>, hasTrack: boolean): string {
  if (!hasTrack) return "Play a song to see its lyrics.";
  if (lyrics.loading) return "Finding lyrics…";
  if (lyrics.instrumental) return "This one’s instrumental.";
  return lyrics.failed ? "Couldn’t load lyrics. Check your connection." : "No lyrics found for this song.";
}

function SyncedLines({ lines, onSeek }: { lines: LyricLine[]; onSeek: (secs: number) => void }) {
  const select = useCallback((position: number) => findActiveLine(lines, position + 0.18), [lines]);
  const active = usePlaybackSelector(select);
  const first = Math.max(0, active - BEFORE);
  const shown = lines.slice(first, Math.max(active, 0) + AFTER + 1);
  const stateOf = (index: number) => (index === active ? "is-now" : index < active ? "is-past" : "");
  return (
    <ol className="skp-lyrics-lines" aria-live="off">
      {shown.map((line, i) => (
        <li key={`${first + i}:${line.timeSecs}`} className={stateOf(first + i)}>
          <button type="button" onClick={() => onSeek(line.timeSecs)}>{line.text || "♪"}</button>
        </li>
      ))}
    </ol>
  );
}
