import { memo } from "react";
import { ArrowUp, Check, Disc3, ListPlus, Play } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { HomeOverview } from "../../types";
import { Cover, formatTime, pad2, SkButton } from "../parts";
import { Skeleton } from "../loaders";
import { react } from "../fx";

/** Shelves are short (the backend sends a handful), so they are never windowed; this caps them anyway. */
const SHELF = 12;
const LIST = 6;

type Song = { id: string; title: string; meta: string; cover?: string; duration?: number };
type FeedProps = {
  overview: HomeOverview | null;
  queued: Set<string>;
  onPlay: AppViewsContext["handlePlayTrack"];
  onQueue: AppViewsContext["handleEnqueueTrack"];
  onOpenAlbum: AppViewsContext["handleSelectAlbum"];
  onTop: () => void;
};

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" · ");

/** Home below the fold (Figma "Home — scrolled"): a sheet that slides up over the pinned stage. */
export const HomeFeed = memo(function HomeFeed({ overview, queued, onPlay, onQueue, onOpenAlbum, onTop }: FeedProps) {
  if (!overview) return <section className="sk-feed" aria-label="More for you"><Skeleton rows={4} variant="cards" label="Loading your Home" /></section>;
  const rotation: Song[] = overview.recent_rotation.slice(0, SHELF).map((t) => ({ id: t.track_id, title: t.title, meta: t.artist, cover: t.cover_art_url }));
  const rediscover: Song[] = overview.rediscover.slice(0, LIST).map((t) => ({
    id: t.track_id, title: t.title, meta: join(t.artist, `played ${t.play_count}×`), cover: t.cover_art_url, duration: t.duration_secs,
  }));
  const forYou: Song[] = overview.for_you.slice(0, LIST).map((t) => ({
    id: t.track_id, title: t.title, meta: join(t.artist_name, t.reasons[0]?.description), duration: t.duration_secs,
  }));
  const list = { queued, onPlay, onQueue };
  return (
    <section className="sk-feed" aria-label="More for you">
      <span className="sk-feed-grabber" aria-hidden="true" />
      <header className="sk-feed-head">
        <h2>More for you <span lang="ja" className="sk-kicker">もっと</span></h2>
        <SkButton size="sm" onClick={onTop} fx="press"><ArrowUp size={16} /> Back to top</SkButton>
      </header>
      {overview.your_week && <YourWeek week={overview.your_week} />}
      {overview.library_moment && <Moment moment={overview.library_moment} onPlay={onPlay} onOpenAlbum={onOpenAlbum} />}
      {rotation.length > 0 && (
        <section className="sk-feed-section" aria-label="Recent Rotation">
          <SectionHead title="Recent Rotation" tag="最近" />
          <div className="sk-shelf">
            {rotation.map((s) => (
              <button key={s.id} type="button" className="sk-shelf-card" onClick={(e) => { react("play", e.currentTarget); void onPlay(s.id); }}>
                <Cover className="sk-cover--card" src={s.cover} trackId={s.id} alt="" />
                <strong>{s.title}</strong>
                <span>{s.meta}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="sk-feed-lists">
        <SongList title="Rediscover" tag="再会" songs={rediscover} {...list} />
        <SongList title="For You" tag="おすすめ" songs={forYou} {...list} />
      </div>
    </section>
  );
});

const SectionHead = ({ title, tag }: { title: string; tag: string }) => (
  <header className="sk-feed-section-head"><h3>{title}</h3><span lang="ja" className="sk-kicker">{tag}</span></header>
);

function YourWeek({ week }: { week: NonNullable<HomeOverview["your_week"]> }) {
  const cells: [string, string][] = [[week.formatted_time, "listened this week"], [String(week.track_count), "songs"], [String(week.artist_count), "artists"]];
  return (
    <section className="sk-panel sk-week" aria-label="Your Week">
      {cells.map(([value, label]) => (
        <div key={label} className="sk-week-cell"><strong>{value}</strong><span>{label}</span></div>
      ))}
      <div className="sk-week-label"><h3>Your Week</h3><span lang="ja" className="sk-kicker">今週</span></div>
    </section>
  );
}

function Moment({ moment, onPlay, onOpenAlbum }: {
  moment: NonNullable<HomeOverview["library_moment"]>; onPlay: FeedProps["onPlay"]; onOpenAlbum: FeedProps["onOpenAlbum"];
}) {
  const first = moment.first_track_id;
  return (
    <section className="sk-panel sk-moment" aria-label="Library Moment">
      <Cover className="sk-cover--moment" src={moment.cover_art_path} trackId={first} alt="" />
      <div className="sk-moment-text">
        <span className="sk-kicker">LIBRARY MOMENT</span>
        <h3>{moment.album_title}</h3>
        <p>{join(moment.artist_name, moment.release_year ? String(moment.release_year) : undefined, `${moment.total_tracks} songs`)}</p>
        <p className="sk-note">{moment.subtitle}</p>
        <div className="sk-row-actions">
          <SkButton tone="primary" size="sm" disabled={!first} onClick={() => first && void onPlay(first)} fx="play"><Play size={16} /> Play album</SkButton>
          <SkButton size="sm" onClick={() => onOpenAlbum(moment.album_id)} fx="select"><Disc3 size={16} /> Open</SkButton>
        </div>
      </div>
    </section>
  );
}

function SongList({ title, tag, songs, queued, onPlay, onQueue }: {
  title: string; tag: string; songs: Song[]; queued: Set<string>; onPlay: FeedProps["onPlay"]; onQueue: FeedProps["onQueue"];
}) {
  if (!songs.length) return null;
  return (
    <section className="sk-panel sk-feed-list" aria-label={title}>
      <SectionHead title={title} tag={tag} />
      {songs.map((s, i) => {
        const isQueued = queued.has(s.id);
        return (
          <div key={s.id} className="sk-feed-row">
            <button type="button" className="sk-feed-row-main" onClick={(e) => { react("play", e.currentTarget); void onPlay(s.id); }}>
              <span className="sk-num">{pad2(i + 1)}</span>
              <Cover className="sk-cover--thumb" src={s.cover} trackId={s.id} alt="" />
              <span className="sk-track-text"><strong>{s.title}</strong><span>{s.meta}</span></span>
              {s.duration ? <span className="sk-time">{formatTime(s.duration)}</span> : null}
            </button>
            <button type="button" className="sk-icon-plain" disabled={isQueued} aria-label={isQueued ? `${s.title} is queued` : `Queue ${s.title}`}
              onClick={(e) => { react("queue", e.currentTarget); void onQueue(s.id); }}>
              {isQueued ? <Check size={18} /> : <ListPlus size={18} />}
            </button>
          </div>
        );
      })}
    </section>
  );
}
