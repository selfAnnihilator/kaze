import { memo, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Ban, Disc3, Download, Ellipsis, FolderPlus, ListEnd, ListPlus } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import { dispatchCommand } from "../../services/api";
import { recommendationPreferences } from "../../services/recommendationPreferences";
import { startDownload, downloadErrorMessage } from "../../services/downloadActions";
import { Cover } from "../parts";
import { react } from "../fx";
import { closeSongMenu, openSongMenu, useSongMenu, type SongMenuState, type SongTarget } from "./songMenuStore";

/** The ⋯ button on a song row. */
export const SongMenuButton = memo(function SongMenuButton({ song }: { song: SongTarget }) {
  return (
    <button type="button" className="sk-icon-plain sk-more" aria-label={`More for ${song.title}`} aria-haspopup="menu"
      onClick={(e: MouseEvent<HTMLButtonElement>) => { e.stopPropagation(); openSongMenu(song, e.currentTarget); }}>
      <Ellipsis size={18} />
    </button>
  );
});

export type MenuActions = Pick<AppViewsContext, "handleEnqueueTrack" | "handleEnqueueRecommendation" | "handleOpenAddToPlaylistModal" | "handleSelectAlbum">;
export type Item = { icon: typeof Ban; label: string; run: () => Promise<unknown> | void; danger?: boolean };

export function itemsFor(song: SongTarget, c: MenuActions): Item[] {
  const rec = song.rec;
  const items: Item[] = rec
    ? [{ icon: ListPlus, label: "Add to queue", run: () => c.handleEnqueueRecommendation(rec) }]
    : [
      { icon: ListEnd, label: "Play next", run: () => c.handleEnqueueTrack(song.id, true) },
      { icon: ListPlus, label: "Add to queue", run: () => c.handleEnqueueTrack(song.id) },
    ];
  items.push(
    { icon: FolderPlus, label: "Add to playlist…", run: () => c.handleOpenAddToPlaylistModal({
      id: song.id, title: song.title, artist: song.artist, album: song.album, cover_art_url: song.cover || undefined,
    }) },
  );
  if (song.online && !song.downloaded) items.push({ icon: Download, label: "Download", run: () => startDownload(song.id) });
  if (song.albumId) items.push({ icon: Disc3, label: "Go to album", run: () => c.handleSelectAlbum(song.albumId!) });
  if (song.online) items.push({ icon: Ban, label: "Not interested", danger: true, run: async () => {
    await dispatchCommand({ command: "DislikeTrack", payload: { track_id: song.id } });
    recommendationPreferences.update([song.id], true);
  } });
  return items;
}

/** Where the menu sits: under the ⋯ and right-aligned to it, kept inside the window. */
function usePlacement(state: SongMenuState, ref: RefObject<HTMLDivElement | null>) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!state || !el) return setPos(null);
    const { width, height } = el.getBoundingClientRect();
    const below = state.y + height + 8 <= window.innerHeight;
    setPos({
      left: Math.max(8, Math.min(state.x - width, window.innerWidth - width - 8)),
      top: below ? state.y + 6 : Math.max(8, state.y - height - 40),
    });
  }, [state, ref]);
  return pos;
}

/** Closes on outside click, Esc, scroll or resize; focuses the first item when it opens. */
function useDismiss(state: SongMenuState, ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (!state) return;
    const outside = (e: Event) => { if (!ref.current?.contains(e.target as Node)) closeSongMenu(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") closeSongMenu(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("scroll", closeSongMenu, true);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", closeSongMenu);
    ref.current?.querySelector("button")?.focus();
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("scroll", closeSongMenu, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", closeSongMenu);
    };
  }, [state, ref]);
}

/** The one song menu (Figma "Song actions menu"), drawn above everything at the ⋯ it came from. */
export const SongMenuHost = memo(function SongMenuHost({ c }: { c: MenuActions }) {
  const state = useSongMenu();
  const ref = useRef<HTMLDivElement>(null);
  const pos = usePlacement(state, ref);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [state]);
  useDismiss(state, ref);
  if (!state) return null;
  const { song } = state;
  const choose = async (item: Item, target: HTMLElement) => {
    react("select", target);
    try {
      await item.run();
      closeSongMenu();
    } catch (failure) {
      setError(item.icon === Download ? downloadErrorMessage(failure) : "That didn’t work. Try again.");
    }
  };
  return createPortal(
    <div ref={ref} className="sk-panel sk-popover sk-song-menu" role="menu" aria-label={`Actions for ${song.title}`}
      style={pos ? { left: pos.left, top: pos.top } : { visibility: "hidden" }}>
      <div className="sk-song-menu-head">
        <Cover className="sk-cover--thumb" src={song.cover} trackId={song.id} alt="" />
        <span className="sk-track-text"><strong>{song.title}</strong><span>{song.artist || "Unknown artist"}</span></span>
      </div>
      {itemsFor(song, c).map((item) => (
        <button key={item.label} type="button" role="menuitem" className={`sk-menu-item${item.danger ? " is-danger" : ""}`}
          onClick={(e) => void choose(item, e.currentTarget)}>
          <item.icon size={17} aria-hidden="true" /> {item.label}
        </button>
      ))}
      {error && <p className="sk-error" role="alert">{error}</p>}
    </div>,
    document.body,
  );
});
