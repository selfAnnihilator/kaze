import { memo, useEffect, useRef, useState } from "react";
import { Ellipsis, Link2, ListMusic, Pencil, Play, Plus, Trash2 } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { Playlist } from "../../types";
import { playlistCollection } from "../../hooks/app/useAppNavigation";
import { ImportPlaylistModal } from "../../components/views/ImportPlaylistModal";
import { CardGrid } from "../CardGrid";
import { Cover, SkButton } from "../parts";
import { react } from "../fx";
import { ConfirmDialog, NameDialog } from "../dialogs/SkDialog";

type Dialog = { kind: "create" } | { kind: "import" } | { kind: "rename" | "delete"; playlist: Playlist } | null;
const NEW_CARD = "new-playlist";
const LIKED = "Liked Songs";

/** Your playlists as cover cards (Figma "Playlists"); a card opens its playlist. Smart mixes live in Discover. */
export const PlaylistsScreen = memo(function PlaylistsScreen({ c }: { c: AppViewsContext }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const own = c.playlists.filter((p) => !p.is_smart_mix);
  const items: (Playlist | typeof NEW_CARD)[] = [...own, NEW_CARD];
  const open = (p: Playlist) => c.handleOpenCollection(playlistCollection(p));
  const card = (item: Playlist | typeof NEW_CARD) => item === NEW_CARD ? (
    <button key={NEW_CARD} type="button" className="sk-playlist-card sk-playlist-card--new" onClick={(e) => { react("select", e.currentTarget); setDialog({ kind: "create" }); }}>
      <span className="sk-new-tile"><span className="sk-new-plus"><Plus size={26} /></span>New playlist</span>
    </button>
  ) : (
    <PlaylistCard key={item.id} playlist={item} c={c} menuOpen={menuFor === item.id} onMenu={(on) => setMenuFor(on ? item.id : null)}
      onOpen={() => open(item)} onRename={() => setDialog({ kind: "rename", playlist: item })} onDelete={() => setDialog({ kind: "delete", playlist: item })} />
  );
  return (
    <div className="sk-screen">
      <header className="sk-screen-head">
        <div className="sk-screen-title"><h1>Playlists</h1><span className="sk-note">{own.length} {own.length === 1 ? "playlist" : "playlists"}</span></div>
        <div className="sk-row-actions">
          <SkButton size="sm" onClick={() => setDialog({ kind: "import" })} fx="press"><Link2 size={16} /> Import from JioSaavn</SkButton>
          <SkButton tone="primary" size="sm" onClick={() => setDialog({ kind: "create" })} fx="select"><Plus size={16} /> New playlist</SkButton>
        </div>
      </header>
      <section className="sk-playlist-grid" aria-label="Your playlists">
        <CardGrid items={items} card={card} label="Your playlists" empty={null} />
      </section>
      <PlaylistDialogs c={c} dialog={dialog} onClose={() => setDialog(null)} />
    </div>
  );
});

const PlaylistCard = memo(function PlaylistCard({ playlist, c, menuOpen, onMenu, onOpen, onRename, onDelete }: {
  playlist: Playlist; c: AppViewsContext; menuOpen: boolean; onMenu: (open: boolean) => void;
  onOpen: () => void; onRename: () => void; onDelete: () => void;
}) {
  const count = playlist.track_count ?? 0;
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) onMenu(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [menuOpen, onMenu]);
  const act = (run: () => unknown) => { onMenu(false); run(); };
  /** Liked Songs is kept by Kaze itself: it can't be renamed or deleted. */
  const editable = playlist.name !== LIKED;
  return (
    <div ref={root} className={`sk-playlist-card${menuOpen ? " is-menu" : ""}`}>
      <button type="button" className="sk-playlist-open" onClick={(e) => { react("select", e.currentTarget); onOpen(); }} aria-label={`Open ${playlist.name}`}>
        <Cover className="sk-cover--card" src={playlist.cover_art_url} trackId={playlist.first_track_id} alt="" />
        <strong>{playlist.name}</strong>
        <span>{count} {count === 1 ? "song" : "songs"}{playlist.description ? ` · ${playlist.description}` : ""}</span>
      </button>
      <button type="button" className="sk-card-play" aria-label={`Play ${playlist.name}`} disabled={!count}
        onClick={(e) => { react("play", e.currentTarget); void c.handlePlayPlaylist(playlist.id); }}><Play size={20} /></button>
      <button type="button" className="sk-card-more" aria-label={`More for ${playlist.name}`} aria-expanded={menuOpen} onClick={() => onMenu(!menuOpen)}>
        <Ellipsis size={18} />
      </button>
      {menuOpen && (
        <div className="sk-panel sk-popover sk-card-menu" role="menu" onKeyDown={(e) => { if (e.key === "Escape") onMenu(false); }}>
          <button type="button" role="menuitem" className="sk-menu-item" disabled={!count} onClick={() => act(() => void c.handlePlayPlaylist(playlist.id))}><Play size={17} /> Play</button>
          <button type="button" role="menuitem" className="sk-menu-item" onClick={() => act(onOpen)}><ListMusic size={17} /> Open</button>
          {editable && <button type="button" role="menuitem" className="sk-menu-item" onClick={() => act(onRename)}><Pencil size={17} /> Rename</button>}
          {editable && <button type="button" role="menuitem" className="sk-menu-item is-danger" onClick={() => act(onDelete)}><Trash2 size={17} /> Delete…</button>}
        </div>
      )}
    </div>
  );
});

function PlaylistDialogs({ c, dialog, onClose }: { c: AppViewsContext; dialog: Dialog; onClose: () => void }) {
  if (!dialog) return null;
  if (dialog.kind === "create") return (
    <NameDialog title="New playlist" tag="新規" label="Name" action="Create" onClose={onClose}
      onSubmit={async (name) => { if (!(await c.handleCreatePlaylist(name))) throw new Error("not created"); }} />
  );
  if (dialog.kind === "import") return (
    <ImportPlaylistModal onClose={onClose} onInspectJioSaavnPlaylist={c.handleInspectJioSaavnPlaylist}
      onSaveImportedPlaylist={c.handleSaveImportedPlaylist} onSearchDirect={c.handleInitiateDirectDownloadSearch}
      currentUser={c.currentUser} onOpenAuthModal={() => c.setIsAuthModalOpen(true)} />
  );
  const { playlist } = dialog;
  if (dialog.kind === "rename") return (
    <NameDialog title="Rename playlist" tag="名前" label="Name" initial={playlist.name} action="Save" onClose={onClose}
      onSubmit={(name) => c.handleRenamePlaylist(playlist.id, name)} />
  );
  return (
    <ConfirmDialog title={`Delete “${playlist.name}”?`} tag="削除" action="Delete" onClose={onClose}
      message={`${playlist.track_count ?? 0} songs. The songs stay in your library; only the playlist goes.`}
      onConfirm={() => c.handleDeletePlaylist(playlist.id)} />
  );
}
