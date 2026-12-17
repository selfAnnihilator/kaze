import type { CollectionData } from "../../views/CollectionDetailView";
import { CollectionDetailView } from "../../views/CollectionDetailView";
import type { AppViewsContext } from "./context";
import { collectionRec } from "../../views/collection/collectionRec";

/** The open album, playlist or mix. */
export function CollectionPane({ c, collection }: { c: AppViewsContext; collection: CollectionData }) {
  return (
    <CollectionDetailView
      key={`${collection.type}:${collection.id}`}
      collection={collection}
      withinArchive={c.isArchiveLiked}
      isLoadingTracks={c.isLoadingCollectionTracks}
      loadingTrackId={c.loadingTrackId}
      onBack={() => {
        if (!c.navigateBack())
          c.navigate({ ...c.destination, collection: null });
      }}
      onPlayTrack={c.handlePlayCollectionTrack}
      onPlayAll={c.handlePlayAllCollection}
      onShuffleAll={c.handleShuffleCollection}
      onAddToWishlist={(track) =>
        c.handleAddToWishlist(track.title, track.artist, track.album)
      }
      onSaveToPlaylists={c.handleSaveCollectionToPlaylists}
      currentPlayingTrackId={
        c.playbackState.is_playing
          ? c.playbackState.current_track?.id
          : undefined
      }
      isPlaying={c.isPlayingThisCollection}
      isSaved={c.isCollectionSaved}
      isShuffled={c.playbackState.is_shuffled}
      trackPlaylistMap={c.regularTrackPlaylistMap}
      userPlaylistIds={c.regularPlaylistIds}
      onAddToPlaylist={(track) =>
        c.handleOpenAddToPlaylistModal({
          id:
            track.matched_local_track_id &&
            !track.matched_local_track_id.startsWith("online:") &&
            !track.matched_local_track_id.startsWith("itunes:")
              ? track.matched_local_track_id
              : track.id,
          title: track.title,
          artist: track.artist,
          album: track.album,
          cover_art_url: track.cover_art_url,
        })
      }
      onRenamePlaylist={c.handleRenamePlaylist}
      onDeletePlaylist={c.handleDeletePlaylist}
      likedTrackIds={c.likedTrackIds}
      onToggleLike={c.handleToggleCollectionLike}
      queuedTrackIds={c.queuedTrackIds}
      onEnqueueTrack={(track) => c.handleEnqueueRecommendation(collectionRec(track))}
    />
  );
}
