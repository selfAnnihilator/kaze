import { memo, type ReactNode } from "react";
import { Camera, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import { useProfileStats, MONTHS, type ProfileStats } from "../../presentation/mobile/profile/useProfileStats";
import { useProfilePhoto as usePhoto } from "../../hooks/useProfilePhoto";
import { Cover, pad2, SkButton } from "../parts";
import { Skeleton } from "../loaders";
import { react } from "../fx";

const TOP = 5;

/** "1h 12m", "48m"; past 100 hours just "212h". */
export function listenTime(seconds: number): string {
  const secs = Math.max(0, seconds || 0);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h >= 100) return `${h}h`;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** Profile & Stats (Figma "Profile & Stats"): photo, listening totals, the month in bars and your tops. */
export const ProfileScreen = memo(function ProfileScreen({ c }: { c: AppViewsContext }) {
  const p = useProfileStats(c);
  const s = p.stats;
  return (
    <div className="sk-screen sk-profile">
      <ProfileHead c={c} />
      {p.failed && !s ? <p className="sk-error" role="alert">Couldn’t load your stats. <button type="button" className="sk-link" onClick={() => void p.reload()}>Retry</button></p> : null}
      <div className="sk-tiles">
        <Tile value={listenTime(s?.daily_seconds ?? 0)} label="today" accent />
        <Tile value={listenTime(s?.weekly_seconds ?? 0)} label="this week" />
        <Tile value={listenTime(s?.monthly_seconds ?? 0)} label="this month" />
        <Tile value={listenTime(s?.total_year_seconds ?? 0)} label={p.isPastYear ? String(p.viewingYear) : "this year"} />
        <Tile value={listenTime(s?.lifetime_seconds ?? 0)} label="all time" />
      </div>
      <MonthGraph p={p} />
      <div className="sk-top-lists">
        <TopList title="Top songs" tag="曲" rows={(s?.top_songs ?? []).slice(0, TOP).map((t) => ({
          key: t.track_id, title: t.title, sub: t.artist_name || "Unknown artist", count: t.play_count, trackId: t.track_id,
          onClick: () => void c.handlePlayTrack(t.track_id),
        }))} />
        <TopList title="Top artists" tag="歌手" rows={(s?.top_artists ?? []).slice(0, TOP).map((a) => ({
          key: a.artist_id, title: a.name, sub: `${a.play_count} plays`, count: a.play_count,
        }))} />
        <TopList title="Top genres" tag="ジャンル" rows={(s?.top_genres ?? []).slice(0, TOP).map((g) => ({
          key: g.genre_id, title: g.name, sub: listenTime(g.total_seconds), count: g.play_count,
        }))} />
      </div>
    </div>
  );
});

function ProfileHead({ c }: { c: AppViewsContext }) {
  const photo = usePhoto(c);
  const user = c.currentUser;
  const name = user?.display_name || user?.username;
  const since = user?.created_at ? new Date(user.created_at * 1000).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : null;
  return (
    <header className="sk-profile-head">
      <div className="sk-profile-avatar">
        <span className="sk-avatar sk-avatar--xl">{user?.avatar_data_url ? <img src={user.avatar_data_url} alt="" /> : (name || "K").slice(0, 1).toUpperCase()}</span>
        {user && (
          <button type="button" className="sk-avatar-edit" aria-label={user.avatar_data_url ? "Change photo" : "Add a photo"} disabled={photo.busy}
            onClick={(e) => { react("press", e.currentTarget); photo.choose(); }}><Camera size={15} /></button>
        )}
        <input ref={photo.input} type="file" accept="image/*" hidden onChange={photo.picked} />
      </div>
      <div className="sk-screen-title">
        <h1>{name || "Guest"}</h1>
        <span className="sk-note">{user ? `Listening since ${since ?? "today"} · synced` : "Sign in in Settings to sync across devices"}</span>
        {photo.error && <span className="sk-error" role="alert">{photo.error}</span>}
      </div>
      {user?.avatar_data_url && <SkButton size="sm" disabled={photo.busy} onClick={photo.remove} fx="press"><Trash2 size={16} /> Remove photo</SkButton>}
    </header>
  );
}

const Tile = ({ value, label, accent }: { value: string; label: string; accent?: boolean }) => (
  <div className={`sk-panel sk-tile${accent ? " is-accent" : ""}`}><strong>{value}</strong><span>{label}</span></div>
);

function MonthGraph({ p }: { p: ProfileStats }) {
  const points = p.stats?.monthly_graph ?? [];
  const max = Math.max(1, ...points.map((d) => d.total_seconds));
  const today = new Date().toISOString().slice(0, 10);
  return (
    <section className="sk-panel sk-month" aria-label="Listening this month">
      <header className="sk-feed-section-head">
        <h3>{MONTHS[p.viewingMonth - 1]?.toLowerCase()} {p.viewingYear}</h3>
        <span className="sk-spacer" />
        <SkButton size="sm" icon aria-label="Previous month" disabled={!p.canPrevMonth} onClick={() => p.stepMonth(-1)}><ChevronLeft size={16} /></SkButton>
        <SkButton size="sm" icon aria-label="Next month" disabled={!p.canNextMonth} onClick={() => p.stepMonth(1)}><ChevronRight size={16} /></SkButton>
      </header>
      {points.length === 0 ? (p.loading ? <Skeleton rows={3} label="Loading your listening" /> : <p className="sk-empty">No listening this month yet.</p>) : (
        <div className="sk-bars" role="img" aria-label={`Daily listening, highest ${listenTime(max)}`}>
          {points.map((d) => (
            <span key={d.date} className={`sk-bar${d.date === today ? " is-today" : ""}`} title={`${d.date}: ${listenTime(d.total_seconds)}`}
              style={{ transform: `scaleY(${Math.max(0.02, d.total_seconds / max)})` }} />
          ))}
        </div>
      )}
    </section>
  );
}

type TopRow = { key: string; title: string; sub: string; count: number; trackId?: string; onClick?: () => void };

function TopList({ title, tag, rows }: { title: string; tag: string; rows: TopRow[] }) {
  return (
    <section className="sk-panel sk-top-list" aria-label={title}>
      <header className="sk-feed-section-head"><h3>{title}</h3><span lang="ja" className="sk-kicker">{tag}</span></header>
      {rows.length === 0 ? <p className="sk-empty">Nothing yet.</p> : rows.map((r, i) => (
        <RowShell key={r.key} onClick={r.onClick}>
          <span className={`sk-num${i === 0 ? " is-first" : ""}`}>{pad2(i + 1)}</span>
          {r.trackId && <Cover className="sk-cover--thumb" trackId={r.trackId} alt="" />}
          <span className="sk-track-text"><strong>{r.title}</strong><span>{r.sub}</span></span>
        </RowShell>
      ))}
    </section>
  );
}

const RowShell = ({ onClick, children }: { onClick?: () => void; children: ReactNode }) => onClick
  ? <button type="button" className="sk-top-row" onClick={(e) => { react("play", e.currentTarget); onClick(); }}>{children}</button>
  : <div className="sk-top-row">{children}</div>;
