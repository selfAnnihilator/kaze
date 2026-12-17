import { memo, useEffect, useState, type CSSProperties } from "react";
import { executeQuery } from "../../services/api";
import { playbackProgress } from "../../services/playbackProgress";
import { Sfx } from "../parts";

/** Used when a song has no measured tempo (online, not analyzed yet, or no steady pulse). */
export const FALLBACK_BPM = 96;
/** A seek (or a stall) moves the song this far from where the clock expected it: re-align the beat. */
const DRIFT_SECONDS = 0.6;

/** Seconds per beat, folded into 70–140 BPM so the pulse is never frantic or sluggish. */
export function beatSeconds(bpm: number | null | undefined): number {
  let b = bpm && Number.isFinite(bpm) && bpm > 0 ? bpm : FALLBACK_BPM;
  while (b > 140) b /= 2;
  while (b < 70) b *= 2;
  return 60 / b;
}

/** Where in the two-beat cycle (ドン!, then ゴゴゴ) the song is at `position`. */
export const beatPhase = (position: number, beat: number) => ((position % (2 * beat)) + 2 * beat) % (2 * beat);

const tempoCache = new Map<string, number | null>();

/** The measured tempo of a local track; online tracks have none. Cached per track. */
function useTrackTempo(trackId: string | undefined, online: boolean | undefined): number | null {
  const known = trackId && !online ? tempoCache.get(trackId) : null;
  const [tempo, setTempo] = useState<{ id?: string; bpm: number | null }>({ id: trackId, bpm: known ?? null });
  useEffect(() => {
    if (!trackId || online !== false) return;
    if (tempoCache.has(trackId)) return setTempo({ id: trackId, bpm: tempoCache.get(trackId) ?? null });
    let live = true;
    executeQuery({ query: "GetTrackTempo", payload: { track_id: trackId } })
      .then((res) => {
        const bpm = typeof res?.data === "number" ? res.data : null;
        tempoCache.set(trackId, bpm);
        if (live) setTempo({ id: trackId, bpm });
      })
      .catch(() => undefined);
    return () => { live = false; };
  }, [trackId, online]);
  return tempo.id === trackId ? tempo.bpm : null;
}

/**
 * ドン! and ゴゴゴ, alternating on the song's beat while it plays: ドン! on even beats, ゴゴゴ on odd.
 * The beat is the measured tempo; it is aligned to the song position when playback starts and
 * again only after a seek or stall (a raw progress listener compares against the clock, no
 * per-tick render). The pulse itself is a CSS animation (transform only).
 */
export const BeatSfx = memo(function BeatSfx({ trackId, online, playing }: {
  trackId?: string; online?: boolean; playing: boolean;
}) {
  const beat = beatSeconds(useTrackTempo(trackId, online));
  const [sync, setSync] = useState({ key: 0, phase: 0 });
  useEffect(() => {
    if (!playing) return;
    let anchor = { pos: playbackProgress.getPosition(), at: performance.now() };
    const align = (pos: number) => {
      anchor = { pos, at: performance.now() };
      setSync((s) => ({ key: s.key + 1, phase: beatPhase(pos, beat) }));
    };
    align(anchor.pos);
    return playbackProgress.subscribe((pos) => {
      const expected = anchor.pos + (performance.now() - anchor.at) / 1000;
      if (Math.abs(pos - expected) > DRIFT_SECONDS) align(pos);
    });
  }, [playing, beat, trackId]);
  const style = { "--sk-beat": `${beat}s`, "--sk-phase": `${-sync.phase}s` } as CSSProperties;
  return (
    <div className="sk-beat" style={style} key={sync.key}>
      <Sfx word="ドン!" className="sk-sfx--hero" />
      <Sfx word="ゴゴゴ" className="sk-sfx--rumble" />
    </div>
  );
});
