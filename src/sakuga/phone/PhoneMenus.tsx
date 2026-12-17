import { memo, useEffect, useRef, useState } from "react";
import { CheckCheck, CircleAlert, Check, Info, Trash2, TriangleAlert, X } from "lucide-react";
import { downloadErrorMessage } from "../../services/downloadActions";
import { Cover } from "../parts";
import { react } from "../fx";
import { ago, type NotificationsApi } from "../chrome/NotificationsPopover";
import { itemsFor, type Item, type MenuActions } from "../menu/SongMenu";
import { closeSongMenu, useSongMenu } from "../menu/songMenuStore";
import type { BackKind } from "./backStack";
import { PhoneSheet } from "./PhoneSheet";

const SHOWN = 30;
const ICONS = { success: Check, error: CircleAlert, info: Info, warning: TriangleAlert } as const;

/** The bell's popup under the top bar (Figma F3). */
export const BellPopup = memo(function BellPopup({ api, onClose }: { api: NotificationsApi; onClose: () => void }) {
  const items = api.items.slice(0, SHOWN);
  return (
    <div className="skp-layer" role="presentation">
      <button type="button" className="skp-scrim skp-scrim--light" aria-label="Close notifications" onClick={onClose} />
      <section className="sk-panel skp-bell-popup" role="dialog" aria-label="Notifications">
        <header className="skp-sheet-head">
          <h2>Notifications</h2>
          {api.unread > 0 && <span className="sk-pill sk-pill--acc">{api.unread} NEW</span>}
          <button type="button" className="sk-icon-plain" aria-label="Mark all as read" disabled={!api.unread} onClick={api.markAll}><CheckCheck size={18} /></button>
          <button type="button" className="sk-icon-plain" aria-label="Clear all notifications" disabled={!items.length} onClick={api.clearAll}><Trash2 size={17} /></button>
        </header>
        {items.length === 0 ? <p className="sk-empty">You’re all caught up.</p> : (
          <ul className="skp-notes">
            {items.map((n) => {
              const Icon = ICONS[n.type] || Info;
              return (
                <li key={n.id} className={`skp-note skp-note--${n.type}${n.read ? "" : " is-unread"}`}>
                  <button type="button" className="skp-row-main" onClick={() => !n.read && api.markRead(n.id)}>
                    <span className="skp-note-icon" aria-hidden="true"><Icon size={16} /></span>
                    <span className="sk-track-text"><strong>{n.title}</strong><span>{n.message}</span></span>
                    <span className="sk-time">{ago(n.timestamp)}</span>
                  </button>
                  <button type="button" className="sk-icon-plain" aria-label={`Dismiss ${n.title}`} onClick={() => api.remove(n.id)}><X size={16} /></button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
});

/**
 * Every ⋯ on the phone opens this sheet (Figma G1) through the shared song-menu store.
 * Opening it adds a Back entry; closing goes through Back so history stays in step.
 */
export const SongSheetHost = memo(function SongSheetHost({ c, push, back }: {
  c: MenuActions; push: (kind: BackKind, onBack: () => void) => void; back: () => void;
}) {
  const state = useSongMenu();
  const entered = useRef(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setError(null);
    if (state && !entered.current) {
      entered.current = true;
      push("overlay", () => { entered.current = false; closeSongMenu(); });
    }
  }, [state, push]);
  if (!state) return null;
  const { song } = state;
  const choose = async (item: Item, target: HTMLElement) => {
    react("select", target);
    try {
      await item.run();
      back();
    } catch (failure) {
      setError(item.label === "Download" ? downloadErrorMessage(failure) : "That didn’t work. Try again.");
    }
  };
  return (
    <PhoneSheet label={`Actions for ${song.title}`} onClose={back} className="skp-song-sheet">
      <div className="skp-song-head">
        <Cover className="sk-cover--thumb" src={song.cover} trackId={song.id} alt="" />
        <span className="sk-track-text"><strong>{song.title}</strong><span>{[song.artist, song.album].filter(Boolean).join(" · ") || "Unknown artist"}</span></span>
      </div>
      <div role="menu" aria-label={`Actions for ${song.title}`}>
        {itemsFor(song, c).map((item) => (
          <button key={item.label} type="button" role="menuitem" className={`skp-action${item.danger ? " is-danger" : ""}`}
            onClick={(e) => void choose(item, e.currentTarget)}>
            <item.icon size={19} aria-hidden="true" /> {item.label}
          </button>
        ))}
      </div>
      {error && <p className="sk-error" role="alert">{error}</p>}
    </PhoneSheet>
  );
});
