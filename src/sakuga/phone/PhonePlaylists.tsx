import { memo, useState, type ReactNode } from "react";
import { Link2, ListMusic, Pencil, Play, Plus, Trash2 } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { Playlist } from "../../types";
import { playlistCollection } from "../../hooks/app/useAppNavigation";
import { ImportPlaylistSheet } from "../../presentation/mobile/playlists/ImportPlaylistSheet";
import { SkButton } from "../parts";
import { react } from "../fx";
import { ConfirmDialog, NameDialog } from "../dialogs/SkDialog";
import { PhoneCardGrid, type PhoneCardData } from "./PhoneCards";
import { PhoneSheet } from "./PhoneSheet";

type Dialog = { kind: "create" } | { kind: "import" } | { kind: "options" | "rename" | "delete"; playlist: Playlist } | null;
/** Liked Songs is kept by Kaze itself: it can't be renamed or deleted. */
const LIKED = "Liked Songs";

/** Playlists as cover cards, two across (Figma D2); a card opens its playlist. Smart mixes live in Discover. */
export const PhonePlaylists = memo(function PhonePlaylists({ c, top }: { c: AppViewsContext; top: ReactNode }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const own = c.playlists.filter((p) => !p.is_smart_mix);
  const cards: PhoneCardData[] = own.map((p) => ({
    key: p.id, title: p.name, sub: `${p.track_count ?? 0} ${(p.track_count ?? 0) === 1 ? "song" : "songs"}`, cover: p.cover_art_url, trackId: p.first_track_id,
    open: () => c.handleOpenCollection(playlistCollection(p)),
    play: p.track_count ? () => void c.handlePlayPlaylist(p.id) : undefined,
    more: () => setDialog({ kind: "options", playlist: p }),
  }));
  return (
    <div className="skp-page">
      {top}
      <div className="skp-list-actions skp-list-actions--wide">
        <SkButton tone="accent" size="sm" onClick={() => setDialog({ kind: "create" })} fx="select"><Plus size={16} /> New playlist</SkButton>
        <SkButton size="sm" onClick={() => setDialog({ kind: "import" })} fx="press"><Link2 size={16} /> Import</SkButton>
      </div>
      <div className="skp-fill">
        <PhoneCardGrid label="Your playlists" cards={cards} empty={<p className="sk-empty">No playlists yet. Make one?</p>} />
      </div>
      <PlaylistDialogs c={c} dialog={dialog} setDialog={setDialog} />
    </div>
  );
});

type DialogProps = { c: AppViewsContext; dialog: NonNullable<Dialog>; setDialog: (d: Dialog) => void; close: () => void };
const withPlaylist = (dialog: NonNullable<Dialog>) => ("playlist" in dialog ? dialog.playlist : null);

/** Each dialog by kind; the playlist ones only open with their playlist. */
const DIALOGS: Record<NonNullable<Dialog>["kind"], (p: DialogProps) => ReactNode> = {
  create: ({ c, close }) => (
    <NameDialog title="Name your playlist" tag="新規" label="Name" action="Create" onClose={close}
      onSubmit={async (name) => { if (!(await c.handleCreatePlaylist(name))) throw new Error("not created"); }} />
  ),
  import: ({ c, close }) => <ImportPlaylistSheet c={c} onClose={close} />,
  options: ({ c, dialog, setDialog }) => <PlaylistOptions c={c} playlist={withPlaylist(dialog)!} setDialog={setDialog} />,
  rename: ({ c, dialog, close }) => {
    const playlist = withPlaylist(dialog)!;
    return <NameDialog title="Rename playlist" tag="名前" label="Name" initial={playlist.name} action="Save" onClose={close}
      onSubmit={(name) => c.handleRenamePlaylist(playlist.id, name)} />;
  },
  delete: ({ c, dialog, close }) => {
    const playlist = withPlaylist(dialog)!;
    return <ConfirmDialog title={`Delete “${playlist.name}”?`} tag="削除" action="Delete" onClose={close}
      message={`${playlist.track_count ?? 0} songs. The songs stay in your library; only the playlist goes.`}
      onConfirm={() => c.handleDeletePlaylist(playlist.id)} />;
  },
};

function PlaylistDialogs({ c, dialog, setDialog }: { c: AppViewsContext; dialog: Dialog; setDialog: (d: Dialog) => void }) {
  if (!dialog) return null;
  return <>{DIALOGS[dialog.kind]({ c, dialog, setDialog, close: () => setDialog(null) })}</>;
}

function PlaylistOptions({ c, playlist, setDialog }: { c: AppViewsContext; playlist: Playlist; setDialog: (d: Dialog) => void }) {
  const editable = playlist.name !== LIKED;
  const act = (run: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => { react("select", e.currentTarget); run(); };
  return (
    <PhoneSheet label={`Options for ${playlist.name}`} onClose={() => setDialog(null)}>
      <header className="skp-sheet-head"><h2>{playlist.name}</h2></header>
      <button type="button" className="skp-action" disabled={!playlist.track_count} onClick={act(() => { setDialog(null); void c.handlePlayPlaylist(playlist.id); })}><Play size={19} /> Play</button>
      <button type="button" className="skp-action" onClick={act(() => { setDialog(null); c.handleOpenCollection(playlistCollection(playlist)); })}><ListMusic size={19} /> Open</button>
      {editable && <button type="button" className="skp-action" onClick={act(() => setDialog({ kind: "rename", playlist }))}><Pencil size={19} /> Rename</button>}
      {editable && <button type="button" className="skp-action is-danger" onClick={act(() => setDialog({ kind: "delete", playlist }))}><Trash2 size={19} /> Delete…</button>}
    </PhoneSheet>
  );
}
