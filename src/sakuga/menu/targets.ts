import type { CollectionTrackItem } from "../../components/views/CollectionDetailView";
import type { Album, DiscoveryRecommendation, Track } from "../../types";
import { collectionRec } from "../../components/views/collection/collectionRec";
import { isOnlineTrack } from "../../trackKind";
import type { SongTarget } from "./songMenuStore";

/** A song from your folders or Kaze downloads. `albums` lets the menu offer Go to album. */
export function trackTarget(track: Track, albums?: Album[]): SongTarget {
  const album = albums?.find((a) => a.title === track.album_title && a.artist_name === track.artist_name);
  return {
    id: track.id, title: track.title, artist: track.artist_name, album: track.album_title, cover: track.cover_art_url,
    online: !!isOnlineTrack(track), downloaded: track.format !== "online", albumId: album?.id,
  };
}

/** A song from Discover or search. */
export function recTarget(rec: DiscoveryRecommendation): SongTarget {
  return {
    id: rec.external_track_id, title: rec.title, artist: rec.artist, album: rec.album, cover: rec.cover_art_url,
    online: !rec.matched_local_track_id, rec,
  };
}

/** A song in a playlist, smart mix or chart. */
export function collectionTarget(track: CollectionTrackItem): SongTarget {
  if (track.rawLocalTrack) return trackTarget(track.rawLocalTrack);
  return {
    id: track.id, title: track.title, artist: track.artist, album: track.album, cover: track.cover_art_url,
    online: !track.matched_local_track_id, downloaded: track.is_downloaded, rec: collectionRec(track),
  };
}
