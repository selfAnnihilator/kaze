import { memo, type CSSProperties } from "react";
import { Camera, Settings } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import { useProfileStats } from "../../presentation/mobile/profile/useProfileStats";
import { useProfilePhoto } from "../../hooks/useProfilePhoto";
import { Cover, HeroTexture, pad2 } from "../parts";
import { Skeleton } from "../loaders";
import { react } from "../fx";
import { listenTime } from "../screens/ProfileScreen";
import { BackBar } from "./PhoneChrome";

const TOP = 5;
type Bar = { key: string; title: string; sub: string; count: number; trackId?: string; onClick?: () => void };

/** Profile & Stats (Figma F1): you, your listening totals, and your top songs and artists as bars. */
export const PhoneProfile = memo(function PhoneProfile({ c, onBack, onSettings }: { c: AppViewsContext; onBack: () => void; onSettings: () => void }) {
  const p = useProfileStats(c);
  const s = p.stats;
  const songs: Bar[] = (s?.top_songs ?? []).slice(0, TOP).map((t) => ({
    key: t.track_id, title: t.title, sub: t.artist_name || "Unknown artist", count: t.play_count, trackId: t.track_id,
    onClick: () => void c.handlePlayTrack(t.track_id),
  }));
  const artists: Bar[] = (s?.top_artists ?? []).slice(0, TOP).map((a) => ({ key: a.artist_id, title: a.name, sub: `${a.play_count} plays`, count: a.play_count }));
  return (
    <div className="skp-page">
      <BackBar title="Profile" onBack={onBack} action={
        <button type="button" className="sk-button sk-button--plain sk-button--sm sk-button--icon" aria-label="Settings" onClick={onSettings}><Settings size={17} /></button>
      } />
      <div className="skp-scroll skp-stack">
        <Hero c={c} />
        {p.failed && !s && <p className="sk-error" role="alert">Couldn’t load your stats. <button type="button" className="sk-link" onClick={() => void p.reload()}>Retry</button></p>}
        <div className="skp-week">
          <Tile value={listenTime(s?.weekly_seconds ?? 0)} label="this week" accent />
          <Tile value={listenTime(s?.monthly_seconds ?? 0)} label="this month" />
          <Tile value={listenTime(s?.lifetime_seconds ?? 0)} label="all time" />
        </div>
        {!s && p.loading ? <Skeleton rows={4} label="Loading your stats" /> : (
          <>
            <Bars title="Top songs" tag="曲" rows={songs} />
            <Bars title="Top artists" tag="歌手" rows={artists} />
          </>
        )}
      </div>
    </div>
  );
});

function Hero({ c }: { c: AppViewsContext }) {
  const photo = useProfilePhoto(c);
  const user = c.currentUser;
  const name = user?.display_name || user?.username;
  const since = user?.created_at ? new Date(user.created_at * 1000).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : null;
  return (
    <section className="sk-panel skp-profile-hero" aria-label="You">
      <HeroTexture />
      <span className="skp-profile-avatar">
        <span className="sk-avatar sk-avatar--xl">{user?.avatar_data_url ? <img src={user.avatar_data_url} alt="" /> : (name || "K").slice(0, 1).toUpperCase()}</span>
        {user && (
          <button type="button" className="sk-avatar-edit" aria-label={user.avatar_data_url ? "Change photo" : "Add a photo"} disabled={photo.busy}
            onClick={(e) => { react("press", e.currentTarget); photo.choose(); }}><Camera size={14} /></button>
        )}
        <input ref={photo.input} type="file" accept="image/*" hidden onChange={photo.picked} />
      </span>
      <span className="sk-track-text">
        <strong>{name || "Guest"}</strong>
        <span>{user ? `Listening since ${since ?? "today"}` : "Sign in in Settings to sync across devices"}</span>
        {photo.error && <span className="sk-error" role="alert">{photo.error}</span>}
      </span>
    </section>
  );
}

const Tile = ({ value, label, accent }: { value: string; label: string; accent?: boolean }) => (
  <div className={`sk-panel skp-week-cell${accent ? " is-accent" : ""}`}><strong>{value}</strong><span>{label}</span></div>
);

function Bars({ title, tag, rows }: { title: string; tag: string; rows: Bar[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="sk-panel skp-bars" aria-label={title}>
      <header className="skp-section-head"><h2>{title}</h2><span lang="ja" className="sk-kicker">{tag}</span></header>
      {rows.length === 0 ? <p className="sk-empty">Nothing yet. Play a few songs.</p> : rows.map((r, i) => {
        const body = (
          <>
            <span className={`sk-num${i === 0 ? " is-first" : ""}`}>{pad2(i + 1)}</span>
            {r.trackId && <Cover className="sk-cover--thumb" trackId={r.trackId} alt="" />}
            <span className="skp-bar-text">
              <strong>{r.title}</strong>
              <span className="skp-bar" aria-hidden="true"><span style={{ "--fill": r.count / max } as CSSProperties} /></span>
              <span>{r.sub}</span>
            </span>
          </>
        );
        return r.onClick
          ? <button key={r.key} type="button" className="skp-bar-row" onClick={(e) => { react("play", e.currentTarget); r.onClick?.(); }}>{body}</button>
          : <div key={r.key} className="skp-bar-row">{body}</div>;
      })}
    </section>
  );
}
