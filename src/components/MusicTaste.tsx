import { memo, useEffect, useRef, useState } from "react";
import { executeQuery } from "../services/api";
import { TASTE_GENRES, TASTE_LANGUAGES, useMusicTaste } from "../presentation/mobile/settings/useMusicTaste";
import { TasteChips } from "./musicTaste/TasteChips";
import { TasteArtistStep } from "./musicTaste/TasteArtistStep";
import type { RecommendationSetup } from "../types";

/**
 * PC Music Taste in two steps, like the phone: song languages and genres, then
 * artists (suggested from those languages, then similar to the last pick).
 * Nothing is capped. Saving with nothing chosen counts as skipping.
 */
export const MusicTaste = memo(function MusicTaste({ initial, userId, onSaved }: { initial?: RecommendationSetup; userId: string; onSaved: () => void }) {
  const t = useMusicTaste(userId, initial, onSaved);
  const [step, setStep] = useState<1 | 2>(1);
  const blocked = t.loading || t.busy;
  const hasChoices = t.languages.length + t.genres.length + t.artists.length > 0;
  return <div className="music-taste" aria-busy={blocked}>
    <p className="taste-kicker">Step {step} of 2</p>
    {t.loading ? <p role="status" className="loading-pulse">Loading your music taste…</p> : <div className="taste-step" key={step}>
      {step === 1 ? <>
        <p>Choose your song languages and any genres. Recommendations start there, then learn from what you listen to.</p>
        <TasteChips label="Languages" options={TASTE_LANGUAGES} selected={t.languages} disabled={blocked} onToggle={t.toggleLanguage} />
        <TasteChips label="Genres" options={TASTE_GENRES} selected={t.genres} disabled={blocked} onToggle={t.toggleGenre} />
      </> : <TasteArtistStep languages={t.languages} selected={t.artists} disabled={blocked} onToggle={t.toggleArtist} />}
    </div>}
    {t.error && <p role="alert">{t.error}</p>}
    <div className="taste-actions">{step === 1 ? <>
      <button className="btn btn-primary" disabled={blocked} onClick={() => setStep(2)}>Next</button>
      <button className="btn btn-secondary" disabled={blocked} onClick={() => void t.save(true)}>Skip for now</button>
    </> : <>
      <button className="btn btn-primary" disabled={blocked} onClick={() => void t.save(!hasChoices)}>{t.busy ? "Saving…" : "Save music taste"}</button>
      <button className="btn btn-secondary" disabled={t.busy} onClick={() => setStep(1)}>Back</button>
    </>}</div>
  </div>;
});
export const RecommendationSetupGate = memo(function RecommendationSetupGate({ ready, userId, onSaved }: { ready: boolean; userId: string; onSaved: () => void }) {
  const [setup, setSetup] = useState<RecommendationSetup | null>(null), [retry, setRetry] = useState(0), [error, setError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void executeQuery({ query: "GetRecommendationSetup" }).then(result => { if (!active) return; if (result.type !== "RecommendationSetup" || !result.data || result.data.user_id !== userId) throw Error("Music setup unavailable"); setSetup(result.data.should_prompt ? result.data : null); setError(false); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [ready, retry, userId]);
  useEffect(() => { if (setup && ready && !dialog.current?.open) dialog.current?.showModal(); }, [setup, ready]);
  if (!ready) return null;
  if (error) return <div className="taste-retry" role="status">Couldn’t load music setup. <button onClick={() => setRetry(v => v + 1)}>Retry</button></div>;
  return setup ? <dialog className="taste-dialog" ref={dialog} aria-labelledby="taste-heading" onCancel={e => { e.preventDefault(); dialog.current?.querySelector<HTMLButtonElement>(".taste-actions .btn-secondary")?.click(); }}>
    <h2 id="taste-heading" tabIndex={-1} autoFocus>Make Kaze yours</h2>
    <MusicTaste userId={userId} initial={setup} onSaved={() => { setSetup(null); onSaved(); }} />
  </dialog> : null;
});
