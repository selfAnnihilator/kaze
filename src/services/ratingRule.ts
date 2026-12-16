import { useSyncExternalStore } from "react";
import { canRateFile } from "../downloadsFolder";
import type { Track } from "../types";

/**
 * Songs from the user's own folders take no like or dislike, on PC and phone:
 * their controls are not shown at all. Online songs and Kaze's downloads (files
 * in Kaze's folder) take both. The backend enforces the same rule.
 */
type Rateable = Partial<Pick<Track, "file_path">>;

let downloadsDir: string | undefined;
const listeners = new Set<() => void>();

/** Called by App whenever settings report Kaze's download folder. */
export function setRatingDownloadsDir(next: string | undefined) {
  if (next === downloadsDir) return;
  downloadsDir = next;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => downloadsDir;

/** Whether a song can be liked or disliked (online or a Kaze download). */
export function canRate(track: Rateable | null | undefined, dir: string | undefined = downloadsDir): boolean {
  return canRateFile(track, dir);
}

/**
 * `canRate`, re-rendering when the download folder becomes known or changes.
 * `undefined` while a file's folder can't be told yet (settings still loading):
 * hide the controls rather than show a Kaze download as a local file.
 */
export function useCanRate(track: Rateable | null | undefined): boolean | undefined {
  const dir = useSyncExternalStore(subscribe, snapshot, snapshot);
  if (!dir && track?.file_path && !track.file_path.startsWith("online://")) return undefined;
  return canRate(track, dir);
}
