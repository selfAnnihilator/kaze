import { memo, useState, type CSSProperties } from "react";
import { usePlaybackProgress } from "../../services/playbackProgress";
import { formatTime } from "../parts";

/**
 * The pink seek slider. It alone subscribes to playback progress, so position
 * ticks never re-render the player or the app around it.
 */
export const SeekBar = memo(function SeekBar({ canSeek = true, buffering = false, onSeek }: {
  canSeek?: boolean;
  buffering?: boolean;
  onSeek: (seconds: number) => void;
}) {
  const { position, duration } = usePlaybackProgress();
  const [dragging, setDragging] = useState<number | null>(null);
  const seekable = canSeek && duration > 0;
  const shown = dragging ?? position;
  const percent = duration > 0 ? Math.min(100, Math.max(0, (shown / duration) * 100)) : 0;
  const commit = (value: string) => {
    if (!seekable) return;
    onSeek(parseFloat(value));
    setDragging(null);
  };
  return (
    <div className="sk-seek" data-buffering={buffering || undefined}>
      <input
        type="range"
        className="sk-range sk-range--seek"
        aria-label="Seek"
        min={0}
        max={duration > 0 ? duration : 100}
        step={0.5}
        value={shown}
        disabled={!seekable}
        title={seekable ? undefined : "Seeking is unavailable for this song"}
        style={{ "--sk-fill": `${percent}%` } as CSSProperties}
        onPointerDown={() => seekable && setDragging(position)}
        onPointerCancel={() => setDragging(null)}
        onChange={(e) => seekable && setDragging(parseFloat(e.target.value))}
        onPointerUp={(e) => commit(e.currentTarget.value)}
        onKeyUp={(e) => commit(e.currentTarget.value)}
      />
      <div className="sk-seek-times">
        <span>{formatTime(shown)}</span>
        <span>{duration > 0 ? formatTime(duration) : "—"}</span>
      </div>
    </div>
  );
});
