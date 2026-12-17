import { memo, type ReactNode } from "react";
import { ArrowLeft, Play, Shuffle } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { CollectionTrackItem } from "../../components/views/CollectionDetailView";
import { Cover, HeroTexture, Sfx, SkButton } from "../parts";
import { TrackList, type SongRow } from "../TrackList";
import { localRows } from "./LibraryScreen";
import { collectionTarget, trackTarget } from "../menu/targets";

/** The album / playlist page: inked hero panel on the left, the track list on the right. */
function DetailLayout({ kicker, title, byline, meta, cover, actions, onBack, list }: {
  kicker: string; title: string; byline?: string; meta: string;
  cover: { src?: string | null; trackId?: string };
  actions: ReactNode; onBack: () => void; list: ReactNode;
}) {
  return (
    <div className="sk-detail">
      <section className="sk-panel sk-detail-hero" aria-label={title}>
        <HeroTexture />
        <Sfx word="キラッ" className="sk-sfx--kira" />
        <button type="button" className="sk-back" onClick={onBack}><ArrowLeft size={16} /> Back</button>
        <Cover className="sk-cover--detail" src={cover.src} trackId={cover.trackId} alt="" />
        <div className="sk-detail-info">
          <span className="sk-kicker">{kicker}</span>
          <h1>{title}</h1>
          {byline && <p className="sk-byline">{byline}</p>}
          <p className="sk-meta">{meta}</p>
        </div>
        <div className="sk-detail-actions">{actions}</div>
      </section>
      <section className="sk-panel sk-detail-list" aria-label="Tracks">
        <header className="sk-panel-head sk-panel-head--rule"><h2>Tracks</h2></header>
        {list}
      </section>
    </div>
  );
}

const minutes = (secs: number) => `${Math.max(1, Math.round(secs / 60))} min`;

/** An album from your own folders (library view scoped to the album). */
export const AlbumScreen = memo(function AlbumScreen({ c }: { c: AppViewsContext }) {
  const album = c.albums.find((a) => a.id === c.destination.libraryAlbumId);
  const rows = localRows(c.tracks);
  const byId = new Map(c.tracks.map((t) => [t.id, t]));
  const total = rows.reduce((sum, r) => sum + (r.duration || 0), 0);
  return (
    <DetailLayout
      kicker={`ALBUM${album?.year ? ` · ${album.year}` : ""}`}
      title={album?.title || c.destination.libraryQuery || "Album"}
      byline={album?.artist_name}
      meta={`${rows.length} songs · ${minutes(total)}`}
      cover={{ src: album?.cover_art_path, trackId: album?.first_track_id || rows[0]?.id }}
      onBack={() => c.navigateBack()}
      actions={<>
        <SkButton tone="primary" size="lg" onClick={() => void c.handleLibraryPlayAll()} fx="play"><Play size={20} /> Play</SkButton>
        <SkButton icon size="md" aria-label="Shuffle" aria-pressed={c.libraryShuffle} className={c.libraryShuffle ? "is-on" : ""}
          onClick={() => void c.handleLibraryToggleShuffle()} fx="press"><Shuffle size={18} /></SkButton>
      </>}
      list={<TrackList rows={rows} currentId={c.playbackState.current_track?.id} playing={c.playbackState.is_playing}
        loadingId={c.loadingTrackId} onPlay={(row) => void c.handleLibraryRowPlay(row.id)}
        menu={(row) => { const t = byId.get(row.id); return t ? trackTarget(t) : null; }} />}
    />
  );
});

const collectionRow = (t: CollectionTrackItem, liked: Set<string>): SongRow => ({
  id: t.id, title: t.title, artist: t.artist || "Unknown Artist", duration: t.duration_secs, liked: liked.has(t.id),
});

/** A playlist, smart mix or chart. */
export const CollectionScreen = memo(function CollectionScreen({ c }: { c: AppViewsContext }) {
  const collection = c.activeCollection;
  if (!collection) return null;
  const items = collection.tracks || [];
  const byId = new Map(items.map((t) => [t.id, t]));
  const total = items.reduce((sum, t) => sum + (t.duration_secs || 0), 0);
  return (
    <DetailLayout
      kicker={collection.tag}
      title={collection.title}
      byline={collection.subtitle}
      meta={c.isLoadingCollectionTracks ? "Loading songs…" : `${items.length} songs · ${minutes(total)}`}
      cover={{ src: collection.cover_art_url || items[0]?.cover_art_url, trackId: items[0]?.id }}
      onBack={() => c.navigateBack()}
      actions={<>
        <SkButton tone="primary" size="lg" disabled={!items.length} onClick={() => void c.handlePlayAllCollection()} fx="play">
          <Play size={20} /> {c.isPlayingThisCollection && c.playbackState.is_playing ? "Pause" : "Play"}
        </SkButton>
        <SkButton icon size="md" aria-label="Shuffle" disabled={!items.length} onClick={() => void c.handleShuffleCollection()} fx="press"><Shuffle size={18} /></SkButton>
      </>}
      list={<TrackList rows={items.map((t) => collectionRow(t, c.likedTrackIds))} currentId={c.playbackState.current_track?.id}
        playing={c.playbackState.is_playing} loadingId={c.loadingTrackId} loading={c.isLoadingCollectionTracks}
        onPlay={(row) => { const item = byId.get(row.id); if (item) void c.handlePlayCollectionTrack(item); }}
        onToggleLike={(row) => { const item = byId.get(row.id); if (item) void c.handleToggleCollectionLike(item, !!row.liked); }}
        menu={(row) => { const item = byId.get(row.id); return item ? collectionTarget(item) : null; }} />}
    />
  );
});
