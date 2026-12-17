import type { Album, DiscoveryRecommendation, Track } from "../../types";

/** What the search screen shows besides the online results. */
export interface SearchExtras {
  libraryTracks: Track[];
  libraryAlbums: Album[];
  artists: string[];
  ownedCount: number;
}

const norm = (s?: string) => (s || "").toLowerCase();
const owned = (r: DiscoveryRecommendation) => !!(r.local_copy || r.matched_local_track_id);

/** Splits "A, B & C feat. D" into single artist names. */
export function splitArtists(artist?: string): string[] {
  return (artist || "").split(/,|&| feat\.? | ft\.? | x /i).map((a) => a.trim()).filter(Boolean);
}

/** Artists named in the results, most frequent first. */
export function resultArtists(results: DiscoveryRecommendation[], limit = 8): string[] {
  const counts = new Map<string, { name: string; n: number; first: number }>();
  results.forEach((r, i) => splitArtists(r.artist).forEach((name) => {
    const key = name.toLowerCase();
    const hit = counts.get(key);
    if (hit) hit.n += 1; else counts.set(key, { name, n: 1, first: i });
  }));
  return [...counts.values()].sort((a, b) => b.n - a.n || a.first - b.first).slice(0, limit).map((a) => a.name);
}

/** Library songs and albums whose title or artist contains every word of the query. */
export function searchExtras(query: string, results: DiscoveryRecommendation[], tracks: Track[], albums: Album[]): SearchExtras {
  const words = norm(query).split(/\s+/).filter(Boolean);
  const matches = (...fields: (string | undefined)[]) => {
    const text = fields.map(norm).join(" ");
    return words.length > 0 && words.every((w) => text.includes(w));
  };
  const ownedIds = new Set(results.map((r) => r.matched_local_track_id).filter(Boolean));
  return {
    libraryTracks: tracks.filter((t) => !t.pending && (ownedIds.has(t.id) || matches(t.title, t.artist_name, t.album_title))).slice(0, 40),
    libraryAlbums: albums.filter((a) => matches(a.title, a.artist_name)).slice(0, 12),
    artists: resultArtists(results),
    ownedCount: results.filter(owned).length,
  };
}

export const isOwned = owned;
