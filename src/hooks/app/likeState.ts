/**
 * The one like path every song shares (no imports: shared and testable).
 *
 * Like music apps do it: each click sends one idempotent "liked = true/false"
 * for the song (`SetSongLiked`). The backend saves the rating and the Liked
 * Songs entry together, so nothing is ever half-done or has to be undone here.
 * The heart flips at once, the last click wins, and brief failures are retried
 * quietly. Only a real refusal (a song from the user's own folders) is shown.
 */

type LikeCommand = { command: string; payload?: Record<string, unknown> };

/** A song as the like buttons describe it. `liked` is what the heart showed. */
export interface OnlineLikeTrack {
  id: string;
  title: string;
  artist: string;
  album?: string;
  cover_art_url?: string;
  preview_url?: string;
  duration_secs?: number;
  liked?: boolean;
}

/** The one command a click sends. An online song's details let it be saved first. */
export function songLikedCommand(track: Pick<OnlineLikeTrack, "id"> & Partial<OnlineLikeTrack>, liked: boolean): LikeCommand {
  return {
    command: "SetSongLiked",
    payload: {
      track_id: track.id, liked, title: track.title, artist: track.artist, album: track.album,
      duration_secs: track.duration_secs, cover_art_url: track.cover_art_url, preview_url: track.preview_url,
    },
  };
}

/** An error's text: Tauri rejects with a plain string, other code with an Error. */
export const errorText = (error: unknown) =>
  typeof error === "string" ? error : (error as { message?: string } | null)?.message || String(error);

/** The backend refused the like (a song from the user's own folders): retrying won't help. */
export const isRefusal = (error: unknown) => errorText(error).includes("own folders");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs `send`, retrying brief failures after each delay; a refusal fails at once. */
export async function withRetry<T>(send: () => Promise<T>, delays: number[] = [250, 750], wait = sleep): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try { return await send(); }
    catch (error) {
      if (isRefusal(error) || attempt >= delays.length) throw error;
      await wait(delays[attempt]);
    }
  }
}

const inFlight = new Set<string>();

/** True while a song's like is still being saved (event replies for it are stale). */
export const isLikePending = (id: string) => inFlight.has(id);

/** How a burst of clicks on one song ended. `failed` is the state that couldn't be saved. */
export type LikeOutcome = { owner: false } | { owner: true; ok: true; liked: boolean } | { owner: true; ok: false; failed: boolean; error: unknown };

/**
 * The last click wins and no click is ignored. Each click records the state the
 * user wants; one request per song runs at a time, and when it finishes, the
 * next is sent only if the wanted state changed meanwhile. Like, unlike, like
 * sends at most two requests and ends liked. The first click of a burst gets
 * the outcome (`owner`); the others return at once.
 */
export function createLikeSync() {
  const wanted = new Map<string, boolean>();
  return async (id: string, liked: boolean, send: (liked: boolean) => Promise<unknown>): Promise<LikeOutcome> => {
    wanted.set(id, liked);
    if (inFlight.has(id)) return { owner: false };
    inFlight.add(id);
    let saved: boolean | undefined;
    try {
      while (wanted.get(id) !== saved) {
        const next = wanted.get(id) as boolean;
        try { await send(next); }
        catch (error) { return { owner: true, ok: false, failed: next, error }; }
        saved = next;
      }
      return { owner: true, ok: true, liked: saved as boolean };
    } finally {
      inFlight.delete(id);
      wanted.delete(id);
    }
  };
}

/** The playlist membership map with a song in or out of Liked Songs. */
export function withLikedEntry(map: Record<string, string[]>, id: string, likedId: string, liked: boolean) {
  const current = map[id] || [];
  if (current.includes(likedId) === liked) return map;
  return { ...map, [id]: liked ? [...current, likedId] : current.filter((playlist) => playlist !== likedId) };
}

/** Songs with one song's rating set (1 liked, 0 none). */
export function withManualLike<T extends { id: string; manual_like?: number | null }>(list: T[], id: string, value: number) {
  // Same array when nothing changes, so the library doesn't re-render for an online song.
  if (!list.some((track) => track.id === id && track.manual_like !== value)) return list;
  return list.map((track) => (track.id === id ? { ...track, manual_like: value } : track));
}
