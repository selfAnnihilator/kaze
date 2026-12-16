import { useRef, type Dispatch, type SetStateAction } from "react";
import type { CollectionData, CollectionTrackItem } from "../../components/views/CollectionDetailView";
import { dispatchCommand, executeQuery } from "../../services/api";
import { isOnlineTrack } from "../../trackKind";
import type { Command, PlaybackState, Playlist, Track } from "../../types";
import { canRate } from "../../services/ratingRule";
import { createLikeSync, errorText, isRefusal, songLikedCommand, withLikedEntry, withManualLike, withRetry, type LikeOutcome, type OnlineLikeTrack } from "./likeState";

interface LikesDeps {
  activeCollection: CollectionData | null;
  setActiveCollection: (value: SetStateAction<CollectionData | null>) => void;
  addAppNotification: (type: "success" | "error" | "info" | "warning", title: string, message: string) => void;
  fetchPlaylists: () => unknown;
  fetchTrackPlaylistMemberships: () => unknown;
  setPlaybackState: Dispatch<SetStateAction<PlaybackState>>;
  setTrackPlaylistMap: Dispatch<SetStateAction<Record<string, string[]>>>;
  setTracks: (update: SetStateAction<Track[]>) => void;
  trackPlaylistMap: Record<string, string[]>;
  tracks: Track[];
  playlists: Playlist[];
}

const isRemoteId = (id: string) => id.startsWith("online:") || id.startsWith("itunes:");

const asCollectionItem = (t: Track): CollectionTrackItem => {
  const isOnline = !!isOnlineTrack(t);
  return {
    id: t.id, title: t.title, artist: t.artist_name || "Unknown Artist", album: t.album_title,
    duration_secs: t.duration_secs ?? 0, cover_art_url: t.cover_art_url, preview_url: t.preview_url,
    is_downloaded: !isOnline, matched_local_track_id: isOnline ? undefined : t.id, rawLocalTrack: isOnline ? undefined : t,
  };
};

/** Saves one song's liked state: one idempotent call, retried quietly on brief failures. */
const saveLiked = (track: Pick<OnlineLikeTrack, "id"> & Partial<OnlineLikeTrack>, liked: boolean) =>
  withRetry(() => dispatchCommand(songLikedCommand(track, liked) as Command));

/** How long after the last click the playlists and memberships are refetched. */
const REFRESH_AFTER_MS = 300;

/**
 * Liking and un-liking songs: local tracks, online songs and whole collections.
 * Every song goes through one like path (see `likeState.ts`). Every click flips
 * the heart at once; the last click wins. Handlers are recreated each render,
 * as they were inline in App.
 */
export function useLikes({ activeCollection, setActiveCollection, addAppNotification, fetchPlaylists, fetchTrackPlaylistMemberships, setPlaybackState, setTrackPlaylistMap, setTracks, trackPlaylistMap, tracks, playlists }: LikesDeps) {
  const sync = useRef(createLikeSync()).current;
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const likedPlaylistId = playlists.find(
    (playlist) => playlist.name === "Liked Songs",
  )?.id;

  const isLikedSongsCollection = (collection: CollectionData | null) =>
    !!collection && (collection.title === "Liked Songs" ||
      (!!likedPlaylistId && (collection.playlistId === likedPlaylistId || collection.id === likedPlaylistId)));

  /** Shows a song as liked or not everywhere at once, before the backend answers. */
  const showLiked = (trackId: string, liked: boolean, likedId = likedPlaylistId) => {
    const value = liked ? 1 : 0;
    setTracks((prev) => withManualLike(prev, trackId, value));
    setPlaybackState((prev) =>
      prev.current_track?.id === trackId
        ? { ...prev, current_track: { ...prev.current_track, manual_like: value } }
        : prev,
    );
    if (likedId) setTrackPlaylistMap((prev) => withLikedEntry(prev, trackId, likedId, liked));
  };

  /** Takes an unliked song out of the open Liked Songs view. */
  const dropFromLikedView = (trackId: string) =>
    setActiveCollection((prev) => {
      if (!prev?.tracks || !isLikedSongsCollection(prev)) return prev;
      const kept = prev.tracks.filter((t) => t.id !== trackId && t.matched_local_track_id !== trackId);
      return { ...prev, tracks: kept, subtitle: `${kept.length} tracks` };
    });

  /** Reloads the open Liked Songs view after a like. */
  const refreshLikedView = async () => {
    if (!activeCollection || !isLikedSongsCollection(activeCollection)) return;
    const playlistId = activeCollection.playlistId || activeCollection.id || likedPlaylistId;
    if (!playlistId) return;
    const res = await executeQuery({ query: "GetPlaylistTracks", payload: { playlist_id: playlistId } });
    const items = ((res.data as Track[] | undefined) || []).map(asCollectionItem);
    setActiveCollection((prev) => (prev ? { ...prev, tracks: items, subtitle: `${items.length} tracks` } : prev));
  };

  /** One refetch after a burst of clicks, with the handlers of the latest render. */
  const latest = useRef({ fetchPlaylists, fetchTrackPlaylistMemberships, refreshLikedView });
  latest.current = { fetchPlaylists, fetchTrackPlaylistMemberships, refreshLikedView };
  const scheduleRefresh = (likedNow: boolean) => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      const { fetchPlaylists: playlists, fetchTrackPlaylistMemberships: memberships, refreshLikedView: likedView } = latest.current;
      void Promise.all([playlists(), memberships()]).then(() => (likedNow ? likedView() : undefined)).catch(console.error);
    }, REFRESH_AFTER_MS);
  };

  /** After a burst: refresh once, or roll the heart back to what the backend kept. */
  const settle = (trackId: string, outcome: LikeOutcome) => {
    if (!outcome.owner) return;
    if (outcome.ok) {
      if (!outcome.liked) dropFromLikedView(trackId);
      scheduleRefresh(outcome.liked);
      return;
    }
    console.error("Failed to update like:", errorText(outcome.error));
    showLiked(trackId, !outcome.failed);
    if (isRefusal(outcome.error)) addAppNotification("info", "Can't like this song", errorText(outcome.error));
    else addAppNotification("error", "Couldn't save your like", "Try again in a moment.");
  };

  /** Likes or unlikes a song that has a library record (Kaze downloads, synced songs). */
  const setLibraryLike = async (trackId: string, liked: boolean) => {
    showLiked(trackId, liked);
    const outcome = await sync(trackId, liked, (next) => saveLiked({ id: trackId }, next));
    settle(trackId, outcome);
  };

  const handleLike = async (trackId: string) => { await setLibraryLike(trackId, true); };
  const handleRemoveFeedback = async (trackId: string) => { await setLibraryLike(trackId, false); };

  /** What the heart shows for a song when the caller didn't say. */
  const isLikedNow = (trackId: string) =>
    (!!likedPlaylistId && (trackPlaylistMap[trackId] || []).includes(likedPlaylistId)) ||
    tracks.some((t) => t.id === trackId && t.manual_like === 1);

  const handleLikeOnline = async (track: OnlineLikeTrack) => {
    const liked = !(track.liked ?? isLikedNow(track.id));
    showLiked(track.id, liked);
    settle(track.id, await sync(track.id, liked, (next) => saveLiked(track, next)));
  };

  const handleToggleCollectionLike = async (track: CollectionTrackItem, isLiked: boolean) => {
    const localId =
      (track.matched_local_track_id && !isRemoteId(track.matched_local_track_id) ? track.matched_local_track_id : undefined) ||
      (!isRemoteId(track.id) && tracks.some((t) => t.id === track.id) ? track.id : undefined);

    // A matched copy from the user's own folders takes no like: the online song does.
    const localTrack = track.rawLocalTrack ?? tracks.find((t) => t.id === localId);
    if (localId && (!localTrack || canRate(localTrack))) {
      await setLibraryLike(localId, !isLiked);
      return;
    }
    await handleLikeOnline({
      id: track.id, title: track.title, artist: track.artist, album: track.album,
      cover_art_url: track.cover_art_url, preview_url: track.preview_url, duration_secs: track.duration_secs,
      liked: isLiked,
    });
  };

  return { likedPlaylistId, handleLike, handleRemoveFeedback, handleLikeOnline, handleToggleCollectionLike };
}
