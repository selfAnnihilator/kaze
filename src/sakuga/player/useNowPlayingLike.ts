import { isOnlineTrack } from "../../trackKind";
import { useCanRate } from "../../services/ratingRule";
import type { NowPlayingBarProps } from "../../components/NowPlayingBar";

/**
 * The playing song's heart, with the same rules as the other players: online
 * songs like through their own path, local songs are never rated.
 */
export function useNowPlayingLike(p: Pick<NowPlayingBarProps, "currentTrack" | "isOnlineLiked" | "onLikeOnline" | "onLike" | "onRemoveFeedback">) {
  const track = p.currentTrack;
  const liked = track?.manual_like === 1 || !!p.isOnlineLiked;
  const rateable = useCanRate(track) === true;
  const toggle = () => {
    if (!track || !rateable) return;
    if (isOnlineTrack(track) === true && p.onLikeOnline) {
      p.onLikeOnline({
        id: track.id, title: track.title, artist: track.artist_name || "Unknown Artist", album: track.album_title,
        cover_art_url: track.cover_art_url, preview_url: track.preview_url, duration_secs: track.duration_secs, liked,
      });
    } else if (liked) p.onRemoveFeedback(track.id);
    else p.onLike(track.id);
  };
  return { liked, rateable, toggle };
}
