import { memo, useState } from "react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import { TASTE_GENRES, TASTE_LANGUAGES, useMusicTaste } from "../../presentation/mobile/settings/useMusicTaste";
import { useArtistSearch, useTasteArtistPicks } from "../../presentation/mobile/settings/useTasteArtistPicks";
import { mergeArtistChoices } from "../../presentation/mobile/settings/artistChoices";
import { SkButton } from "../parts";
import { react } from "../fx";
import { SettingsSection } from "./settingsParts";

const has = (list: string[], value: string) => list.some((v) => v.toLowerCase() === value.toLowerCase());

function Chips({ label, options, selected, disabled, onToggle }: {
  label: string; options: readonly string[]; selected: string[]; disabled: boolean; onToggle: (v: string) => void;
}) {
  return (
    <fieldset className="sk-chip-group" disabled={disabled}>
      <legend>{label} <span className="sk-note">{selected.length} chosen</span></legend>
      <div className="sk-chips">
        {options.map((o) => (
          <button key={o} type="button" className="sk-pick" aria-pressed={has(selected, o)}
            onClick={(e) => { react("toggle", e.currentTarget); onToggle(o); }}>{o}</button>
        ))}
      </div>
    </fieldset>
  );
}

/** Artists from the chosen languages, then ones like the last pick; typing searches. */
function ArtistChips({ languages, selected, disabled, onToggle }: { languages: string[]; selected: string[]; disabled: boolean; onToggle: (v: string) => void }) {
  const { search, setSearch, suggestions, searchError } = useArtistSearch();
  const { pool, related, loading } = useTasteArtistPicks(languages, selected[selected.length - 1]);
  const choices = mergeArtistChoices(selected, search.trim() ? suggestions : [...related, ...pool]);
  return (
    <div className="sk-chip-group">
      <input className="sk-input" type="search" aria-label="Find an artist" placeholder="Find an artist" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Chips label="Artists" options={choices} selected={selected} disabled={disabled} onToggle={onToggle} />
      {!choices.length && <p className="sk-note" role="status">{loading && !search ? "Loading artists…" : "Search for an artist to add them."}</p>}
      {searchError && <p className="sk-error" role="alert">{searchError}</p>}
    </div>
  );
}

/** Settings › Music taste (Figma "Settings — taste, profile, folders"): languages, genres, then artists. */
export const TasteSettings = memo(function TasteSettings({ c }: { c: AppViewsContext }) {
  const t = useMusicTaste(c.currentUser?.id || "default", undefined, c.handleTasteSaved);
  const [saved, setSaved] = useState(false);
  const blocked = t.loading || t.busy;
  const save = async () => {
    setSaved(false);
    await t.save(t.languages.length + t.genres.length + t.artists.length === 0);
    setSaved(true);
  };
  return (
    <SettingsSection title="Music taste" tag="好み">
      <p className="sk-note">Recommendations start from these, then learn from what you play.</p>
      {t.loading ? <p className="sk-note" role="status">Loading your music taste…</p> : <>
        <Chips label="Languages" options={TASTE_LANGUAGES} selected={t.languages} disabled={blocked} onToggle={t.toggleLanguage} />
        <Chips label="Genres" options={TASTE_GENRES} selected={t.genres} disabled={blocked} onToggle={t.toggleGenre} />
        <ArtistChips languages={t.languages} selected={t.artists} disabled={blocked} onToggle={t.toggleArtist} />
      </>}
      {t.error && <p className="sk-error" role="alert">{t.error}</p>}
      <div className="sk-row-actions">
        <SkButton tone="primary" size="sm" disabled={blocked} onClick={() => void save()} fx="select">{t.busy ? "Saving…" : "Save taste"}</SkButton>
        {saved && !t.error && !t.busy && <span className="sk-note" role="status">Saved.</span>}
      </div>
    </SettingsSection>
  );
});
