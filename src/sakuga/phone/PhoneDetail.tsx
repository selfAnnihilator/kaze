import { memo, type ReactNode } from "react";
import { Play, Shuffle } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { CollectionTrackItem } from "../../components/views/CollectionDetailView";
import { Cover, HeroTexture, SkButton } from "../parts";
import { TrackList, type SongRow } from "../TrackList";
import { localRows } from "../screens/LibraryScreen";
import { collectionTarget, trackTarget } from "../menu/targets";
import { BackBar } from "./PhoneChrome";

const minutes = (secs: number) => `${Math.max(1, Math.round(secs / 60))} min`;

/** An album, playlist, smart mix or chart (Figma D3): inked header card, play and shuffle, then the songs. */
function Detail({ kicker, title, meta, cover, actions, list, onBack }: {
  kicker: string; title: string; meta: string; cover: { src?: string | null; trackId?: string };
  actions: ReactNode; list: ReactNode; onBack: () => void;
}) {
  return (
    <div className="skp-page">
      <BackBar title={kicker.split(" · ")[0].toLowerCase().replace(/^\w/, (l) => l.toUpperCase())} onBack={onBack} />
      <section className="sk-panel skp-detail-head" aria-label={title}>
        <HeroTexture />
        <Cover className="sk-cover--card" src={cover.src} trackId={cover.trackId} alt="" />
        <span className="sk-track-text"><span className="sk-kicker">{kicker}</span><strong>{title}</strong><span>{meta}</span></span>
      </section>
      <div className="skp-list-actions">{actions}</div>
      <div className="skp-fill">{list}</div>
    </div>
  );
}

export const PhoneAlbum = memo(function PhoneAlbum({ c, onBack }: { c: AppViewsContext; onBack: () => void }) {
  const album = c.albums.find((a) => a.id === c.destination.libraryAlbumId);
  const rows = localRows(c.tracks);
  const byId = new Map(c.tracks.map((t) => [t.id, t]));
  const total = rows.reduce((sum, r) => sum + (r.duration || 0), 0);
  return (
    <Detail kicker={`ALBUM${album?.year ? ` · ${album.year}` : ""}`} title={album?.title || c.destination.libraryQuery || "Album"}
      meta={[album?.artist_name, `${rows.length} songs · ${minutes(total)}`].filter(Boolean).join(" · ")}
      cover={{ src: album?.cover_art_path, trackId: album?.first_track_id || rows[0]?.id }} onBack={onBack}
      actions={<>
        <SkButton tone="primary" size="md" onClick={() => void c.handleLibraryPlayAll()} fx="play"><Play size={18} /> Play</SkButton>
        <SkButton icon size="md" aria-label="Shuffle" aria-pressed={c.libraryShuffle} className={c.libraryShuffle ? "is-on" : ""}
          onClick={() => void c.handleLibraryToggleShuffle()} fx="press"><Shuffle size={18} /></SkButton>
      </>}
      list={<TrackList rows={rows} currentId={c.playbackState.current_track?.id} playing={c.playbackState.is_playing}
        loadingId={c.loadingTrackId} onPlay={(row) => void c.handleLibraryRowPlay(row.id)}
        menu={(row) => { const t = byId.get(row.id); return t ? trackTarget(t) : null; }} />} />
  );
});

const collectionRow = (t: CollectionTrackItem, liked: Set<string>): SongRow => ({
  id: t.id, title: t.title, artist: t.artist || "Unknown Artist", duration: t.duration_secs, liked: liked.has(t.id),
});

export const PhoneCollection = memo(function PhoneCollection({ c, onBack }: { c: AppViewsContext; onBack: () => void }) {
  const collection = c.activeCollection;
  if (!collection) return null;
  const items = collection.tracks || [];
  const byId = new Map(items.map((t) => [t.id, t]));
  const total = items.reduce((sum, t) => sum + (t.duration_secs || 0), 0);
  const playing = c.isPlayingThisCollection && c.playbackState.is_playing;
  return (
    <Detail kicker={collection.tag} title={collection.title} onBack={onBack}
      meta={c.isLoadingCollectionTracks ? "Loading songs…" : `${items.length} songs · ${minutes(total)}`}
      cover={{ src: collection.cover_art_url || items[0]?.cover_art_url, trackId: items[0]?.id }}
      actions={<>
        <SkButton tone="primary" size="md" disabled={!items.length} onClick={() => void c.handlePlayAllCollection()} fx="play"><Play size={18} /> {playing ? "Pause" : "Play"}</SkButton>
        <SkButton icon size="md" aria-label="Shuffle" disabled={!items.length} onClick={() => void c.handleShuffleCollection()} fx="press"><Shuffle size={18} /></SkButton>
      </>}
      list={<TrackList rows={items.map((t) => collectionRow(t, c.likedTrackIds))} currentId={c.playbackState.current_track?.id}
        playing={c.playbackState.is_playing} loadingId={c.loadingTrackId} loading={c.isLoadingCollectionTracks}
        onPlay={(row) => { const item = byId.get(row.id); if (item) void c.handlePlayCollectionTrack(item); }}
        onToggleLike={(row) => { const item = byId.get(row.id); if (item) void c.handleToggleCollectionLike(item, !!row.liked); }}
        menu={(row) => { const item = byId.get(row.id); return item ? collectionTarget(item) : null; }} />} />
  );
});
