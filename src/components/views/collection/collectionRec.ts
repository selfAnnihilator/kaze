import type { DiscoveryRecommendation } from "../../../types";
import type { CollectionTrackItem } from "./types";

/** The recommendation a collection song is queued as: its own, or one built from the row. */
export function collectionRec(track: CollectionTrackItem): DiscoveryRecommendation {
  return track.rawRecommendation || {
    external_track_id: track.id,
    provider: track.matched_local_track_id ? "library" : "online",
    provider_id: track.id,
    title: track.title,
    artist: track.artist,
    album: track.album,
    duration_secs: track.duration_secs,
    cover_art_url: track.cover_art_url,
    preview_url: track.preview_url,
    matched_local_track_id: track.matched_local_track_id,
    match_status: track.matched_local_track_id ? "EXACT_MATCH" : "NOT_FOUND",
    recommendation_reason: "From collection",
    in_wishlist: false,
  };
}
