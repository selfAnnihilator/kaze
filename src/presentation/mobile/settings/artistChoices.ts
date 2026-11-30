/** Suggestions shown under the chosen artists. */
const SUGGESTION_LIMIT = 30;

/**
 * Every chosen artist (there is no limit), then up to 30 new suggestions,
 * skipping names already chosen or repeated (case-insensitive).
 */
export function mergeArtistChoices(selected: string[], suggestions: string[]): string[] {
  const seen = new Set(selected.map((name) => name.trim().toLowerCase()));
  const fresh = suggestions.filter((name) => {
    const key = name.trim().toLowerCase();
    return key && !seen.has(key) && seen.add(key);
  });
  return [...selected, ...fresh.slice(0, SUGGESTION_LIMIT)];
}
