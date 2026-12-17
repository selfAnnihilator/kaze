import { memo, useCallback } from "react";
import { X } from "lucide-react";
import type { LyricLine, Track } from "../../types";
import { useLyrics } from "../../presentation/mobile/lyrics/useLyrics";
import { findActiveLine } from "../../components/views/LyricsView";
import { usePlaybackSelector } from "../../services/playbackProgress";
import { Cover, HeroTexture, SkButton } from "../parts";

const BEFORE = 2;
const AFTER = 5;

/** Lyrics (Figma "Lyrics"): the current line big with a pink marker. Only the line list re-renders as the song plays. */
export const LyricsPanel = memo(function LyricsPanel({ track, cover, onSeek, onClose }: {
  track: Track | undefined; cover?: string | null; onSeek: (secs: number) => void; onClose: () => void;
}) {
  const lyrics = useLyrics(track);
  return (
    <section className="sk-panel sk-lyrics" aria-label="Lyrics">
      <HeroTexture />
      <header className="sk-lyrics-head">
        <Cover className="sk-cover--thumb" src={cover || track?.cover_art_url} trackId={track?.id} alt="" />
        <span className="sk-track-text">
          <strong>{track?.title || "Nothing playing"}</strong>
          <span>{track?.artist_name || ""}</span>
        </span>
        {lyrics.synced.length > 0 && <span className="sk-chip"><span className="sk-dot" aria-hidden="true" />SYNCED</span>}
        <SkButton size="sm" onClick={onClose} fx="press"><X size={16} /> Close lyrics</SkButton>
      </header>
      {track ? <LyricsBody lyrics={lyrics} onSeek={onSeek} /> : <p className="sk-empty">Play a song to see its lyrics.</p>}
    </section>
  );
});

/** Timed lines, plain lines, or why there are none. */
function LyricsBody({ lyrics, onSeek }: { lyrics: ReturnType<typeof useLyrics>; onSeek: (secs: number) => void }) {
  if (lyrics.synced.length) return <SyncedLines lines={lyrics.synced} onSeek={onSeek} />;
  if (lyrics.plain.length) return <div className="sk-lyrics-plain">{lyrics.plain.map((l, i) => <p key={i}>{l}</p>)}</div>;
  return <p className="sk-empty">{emptyNote(lyrics)}</p>;
}

function emptyNote(lyrics: ReturnType<typeof useLyrics>): string {
  if (lyrics.loading) return "Finding lyrics…";
  if (lyrics.instrumental) return "This one’s instrumental.";
  return lyrics.failed ? "Couldn’t load lyrics. Check your connection." : "No lyrics found for this song.";
}

/** The window of lines around the current one; click a line to jump there. */
function SyncedLines({ lines, onSeek }: { lines: LyricLine[]; onSeek: (secs: number) => void }) {
  const select = useCallback((position: number) => findActiveLine(lines, position + 0.18), [lines]);
  const active = usePlaybackSelector(select);
  const first = Math.max(0, active - BEFORE);
  const shown = lines.slice(first, Math.max(active, 0) + AFTER + 1);
  const stateOf = (index: number) => (index === active ? "is-now" : index < active ? "is-past" : "");
  return (
    <ol className="sk-lyrics-lines" aria-live="off">
      {shown.map((line, i) => (
        <li key={`${first + i}:${line.timeSecs}`} className={stateOf(first + i)}>
          <button type="button" onClick={() => onSeek(line.timeSecs)}>{line.text || "♪"}</button>
        </li>
      ))}
    </ol>
  );
}
