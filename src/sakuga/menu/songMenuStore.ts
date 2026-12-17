import { useSyncExternalStore } from "react";
import type { DiscoveryRecommendation } from "../../types";

/** What the song menu acts on. `online` decides Download and Not interested (local songs are never rated). */
export type SongTarget = {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  cover?: string | null;
  online: boolean;
  albumId?: string;
  downloaded?: boolean;
  /** Online songs from Discover, charts and mixes queue through their recommendation. */
  rec?: DiscoveryRecommendation;
};

export type SongMenuState = { song: SongTarget; x: number; y: number } | null;

let state: SongMenuState = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** One menu for the whole app: any ⋯ button opens it at its own corner. */
export function openSongMenu(song: SongTarget, anchor: HTMLElement) {
  const rect = anchor.getBoundingClientRect();
  state = { song, x: rect.right, y: rect.bottom };
  emit();
}

export function closeSongMenu() {
  if (!state) return;
  state = null;
  emit();
}

export function useSongMenu(): SongMenuState {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => state,
    () => null,
  );
}
