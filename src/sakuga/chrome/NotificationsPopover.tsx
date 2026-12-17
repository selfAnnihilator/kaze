import { memo, useEffect, useRef, useState } from "react";
import { Bell, Check, CheckCheck, CircleAlert, Info, Trash2, TriangleAlert, X } from "lucide-react";
import type { AppNotification } from "../../types";
import { react } from "../fx";

export type NotificationsApi = {
  items: AppNotification[];
  unread: number;
  markRead: (id: string) => void;
  markAll: () => void;
  clearAll: () => void;
  remove: (id: string) => void;
};

/** The popup shows the latest ones; older ones stay in history but are not drawn. */
const SHOWN = 30;
const ICONS = { success: Check, error: CircleAlert, info: Info, warning: TriangleAlert } as const;

/** "2m", "3h", "Mon", "12 Dec". Timestamps may be seconds or milliseconds. */
export function ago(timestamp: number, now = Date.now()): string {
  const ms = timestamp < 1e12 ? timestamp * 1000 : timestamp;
  const mins = Math.max(0, Math.floor((now - ms) / 60000));
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)}h`;
  const date = new Date(ms);
  return mins < 7 * 24 * 60 ? date.toLocaleDateString(undefined, { weekday: "short" }) : date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** The bell in the top bar and its popup (Figma "Notifications — popup"). Closes on outside click or Esc. */
export const NotificationsBell = memo(function NotificationsBell({ api }: { api: NotificationsApi }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); window.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div className="sk-bell-wrap" ref={root}>
      <button type="button" className={`sk-button sk-button--plain sk-button--sm sk-button--icon sk-bell${open ? " is-on" : ""}`}
        aria-label={api.unread ? `Notifications, ${api.unread} new` : "Notifications"} aria-expanded={open} aria-haspopup="dialog"
        onClick={(e) => { if (!open) react("toggle", e.currentTarget); setOpen(!open); }}>
        <Bell size={18} />
        {api.unread > 0 && <span className="sk-badge" aria-hidden="true">{api.unread > 9 ? "9+" : api.unread}</span>}
      </button>
      {open && <Popup api={api} />}
    </div>
  );
});

function Popup({ api }: { api: NotificationsApi }) {
  const items = api.items.slice(0, SHOWN);
  return (
    <section className="sk-panel sk-popover sk-notifications" role="dialog" aria-label="Notifications">
      <header className="sk-popover-head">
        <h2>Notifications</h2>
        {api.unread > 0 && <span className="sk-pill sk-pill--acc">{api.unread} NEW</span>}
        <span className="sk-spacer" />
        <button type="button" className="sk-icon-plain" aria-label="Mark all as read" disabled={!api.unread} onClick={api.markAll}><CheckCheck size={18} /></button>
        <button type="button" className="sk-icon-plain" aria-label="Clear all notifications" disabled={!items.length} onClick={api.clearAll}><Trash2 size={17} /></button>
      </header>
      {items.length === 0 ? <p className="sk-empty">You’re all caught up.</p> : (
        <ul className="sk-notification-list">
          {items.map((n) => {
            const Icon = ICONS[n.type] || Info;
            return (
              <li key={n.id} className={`sk-notification sk-notification--${n.type}${n.read ? "" : " is-unread"}`}>
                <button type="button" className="sk-notification-main" onClick={() => !n.read && api.markRead(n.id)}>
                  <span className="sk-notification-icon" aria-hidden="true"><Icon size={16} /></span>
                  <span className="sk-track-text"><strong>{n.title}</strong><span>{n.message}</span></span>
                  <span className="sk-notification-meta">
                    <span className="sk-time">{ago(n.timestamp)}</span>
                    {!n.read && <span className="sk-dot" aria-label="Unread" />}
                  </span>
                </button>
                <button type="button" className="sk-icon-plain" aria-label={`Dismiss ${n.title}`} onClick={() => api.remove(n.id)}><X size={16} /></button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
