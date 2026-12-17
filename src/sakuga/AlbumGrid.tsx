import { memo } from "react";
import type { Album } from "../types";
import { CardGrid, type RowHeight } from "./CardGrid";
import { Cover } from "./parts";
import { react } from "./fx";

/** Albums as inked cards, windowed by row. */
export const AlbumGrid = memo(function AlbumGrid({ albums, onOpen, onEndReached, min, rowHeight }: {
  albums: Album[];
  min?: number;
  rowHeight?: RowHeight;
  onOpen: (albumId: string) => void;
  onEndReached?: () => void;
}) {
  const card = (album: Album) => (
    <button key={album.id} type="button" className="sk-album-card" onClick={(e) => { react("select", e.currentTarget); onOpen(album.id); }}>
      <Cover className="sk-cover--card" src={album.cover_art_path} trackId={album.first_track_id} alt="" />
      <strong>{album.title}</strong>
      <span>{album.artist_name || "Unknown Artist"}{album.year ? ` · ${album.year}` : ""}</span>
    </button>
  );
  return <CardGrid items={albums} card={card} label="Albums" onEndReached={onEndReached} min={min} rowHeight={rowHeight}
    empty={<p className="sk-empty">No albums yet. Add a music folder in Settings.</p>} />;
});
