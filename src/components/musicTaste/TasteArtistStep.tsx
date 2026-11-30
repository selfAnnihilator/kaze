import { useArtistSearch, useTasteArtistPicks } from "../../presentation/mobile/settings/useTasteArtistPicks";
import { mergeArtistChoices } from "../../presentation/mobile/settings/artistChoices";

/**
 * Step 2 of the PC Music Taste: artists from the chosen languages, then ones
 * similar to the last pick, or search results while typing. No limit.
 */
export function TasteArtistStep({ languages, selected, disabled, onToggle }: {
  languages: string[];
  selected: string[];
  disabled: boolean;
  onToggle: (name: string) => void;
}) {
  const { search, setSearch, suggestions, searchError } = useArtistSearch();
  const { pool, related, loading } = useTasteArtistPicks(languages, selected[selected.length - 1]);
  const chosen = new Set(selected.map((name) => name.trim().toLowerCase()));
  // Every chosen artist stays visible, followed by up to 30 new suggestions.
  const choices = mergeArtistChoices(selected, search.trim() ? suggestions : [...related, ...pool]);
  const empty = loading && !search ? "Loading artists…" : "Search for an artist to add them.";
  return (
    <fieldset className="taste-group" disabled={disabled}>
      <legend>Artists <span className="taste-count">{selected.length} chosen</span></legend>
      <p className="taste-hint">Choose as many artists as you like. Pick one to see more like them.</p>
      <label htmlFor="taste-artist-search">Find an artist</label>
      <input id="taste-artist-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)}
        placeholder="Search artists" autoComplete="off" />
      <div className="taste-choices taste-artists" aria-label="Artists">
        {choices.map((name) => (
          <button type="button" key={name} aria-pressed={chosen.has(name.trim().toLowerCase())} onClick={() => onToggle(name)}>
            {name}
          </button>
        ))}
      </div>
      {!choices.length && <p className="taste-hint" role="status">{empty}</p>}
      {searchError && <p role="alert">{searchError}</p>}
    </fieldset>
  );
}
