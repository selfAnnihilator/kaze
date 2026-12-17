import { memo, useCallback, useEffect, useRef, type ReactNode, type UIEvent } from "react";
import { Check, ListPlus } from "lucide-react";
import type { NowPlayingBarProps } from "../../components/NowPlayingBar";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { HomeOverview } from "../../types";
import { isOnlineTrack } from "../../trackKind";
import { Cover, HeroTexture, pad2 } from "../parts";
import { Skeleton } from "../loaders";
import { react } from "../fx";
import { BeatSfx } from "../player/BeatSfx";
import { SeekBar } from "../player/SeekBar";
import { Transport } from "../player/Transport";
import type { FlowProps } from "../SideColumn";
import { FlowBar } from "./FlowBar";

const SHELF = 12;
const LIST = 6;
/** Past this much scroll the feed covers the stage, so the mini deck shows. */
const COVERED_AT = 360;

type Song = { id: string; title: string; meta: string; cover?: string };
type Feed = { onPlay: AppViewsContext["handlePlayTrack"]; onQueue: AppViewsContext["handleEnqueueTrack"]; queued: Set<string> };
const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" · ");

/**
 * Home (Figma B1/B2): the now-playing stage stays pinned while the feed slides up over
 * it. Scrolling only flips `data-covered` on the shell when it crosses the line, so the
 * mini deck can show; it never sets React state.
 */
export const PhoneHome = memo(function PhoneHome({ p, flow, c, top, onOpenPlayer }: {
  p: NowPlayingBarProps; flow: FlowProps; c: AppViewsContext; top: ReactNode; onOpenPlayer: () => void;
}) {
  const onScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
    const shell = e.currentTarget.closest<HTMLElement>(".sk-phone");
    const covered = e.currentTarget.scrollTop > COVERED_AT;
    if (shell && (shell.dataset.covered === "true") !== covered) shell.dataset.covered = String(covered);
  }, []);
  const scroller = useRef<HTMLDivElement>(null);
  // Home opens at the top: the stage shows, so the mini deck hides again.
  useEffect(() => {
    const shell = scroller.current?.closest<HTMLElement>(".sk-phone");
    if (shell) delete shell.dataset.covered;
  }, []);
  const feed: Feed = { onPlay: c.handlePlayTrack, onQueue: c.handleEnqueueTrack, queued: c.queuedTrackIds };
  return (
    <div ref={scroller} className="skp-scroll skp-home" onScroll={onScroll}>
      {top}
      <div className="skp-stage-pin">
        <Stage p={p} onOpenPlayer={onOpenPlayer} />
        <Transport p={p} />
        <FlowBar {...flow} />
      </div>
      <HomeFeed overview={c.homeOverview} feed={feed} onOpenAlbum={c.handleSelectAlbum} />
    </div>
  );
});

const Stage = memo(function Stage({ p, onOpenPlayer }: { p: NowPlayingBarProps; onOpenPlayer: () => void }) {
  const track = p.currentTrack;
  const state = p.playbackState;
  const status = p.isLoading ? "LOADING" : state.is_playing ? "NOW PLAYING" : track ? "PAUSED" : "READY";
  return (
    <section className={`sk-panel skp-stage sk-beat-host${state.is_playing ? " is-playing" : ""}`} aria-label="Now playing">
      <HeroTexture />
      <span className="sk-chip"><span className="sk-dot" aria-hidden="true" />{status}</span>
      <button type="button" className="skp-stage-art" aria-label="Open the player" disabled={!track} onClick={onOpenPlayer}>
        <Cover className="sk-cover--hero" src={p.coverArtUrl || track?.cover_art_url} trackId={track?.id} alt={track?.title} />
      </button>
      <BeatSfx trackId={track?.id} online={isOnlineTrack(track)} playing={state.is_playing} />
      <span className="sk-kicker">
        {state.current_queue_index != null && track ? `TRACK ${pad2(state.current_queue_index + 1)}` : "KAZE"}
        {p.originName ? ` · ${p.originName}` : ""}
      </span>
      <h2 className="skp-stage-title">{track?.title || "Pick something to play"}</h2>
      <p className="skp-stage-by"><strong>{track?.artist_name || (track ? "Unknown Artist" : "Your library is ready")}</strong>
        {track?.album_title && <span> · {track.album_title}</span>}</p>
      <SeekBar canSeek={state.can_seek !== false && !!track} buffering={p.isLoading} onSeek={p.onSeek} />
    </section>
  );
});

function HomeFeed({ overview, feed, onOpenAlbum }: { overview: HomeOverview | null; feed: Feed; onOpenAlbum: (id: string) => void }) {
  if (!overview) return <section className="skp-feed"><Skeleton rows={4} variant="cards" label="Loading your Home" /></section>;
  const rotation: Song[] = overview.recent_rotation.slice(0, SHELF).map((t) => ({ id: t.track_id, title: t.title, meta: t.artist, cover: t.cover_art_url }));
  const rediscover: Song[] = overview.rediscover.slice(0, LIST).map((t) => ({ id: t.track_id, title: t.title, meta: join(t.artist, `played ${t.play_count}×`), cover: t.cover_art_url }));
  const forYou: Song[] = overview.for_you.slice(0, LIST).map((t) => ({ id: t.track_id, title: t.title, meta: join(t.artist_name, t.reasons[0]?.description) }));
  return (
    <section className="skp-feed" aria-label="More for you">
      <span className="sk-feed-grabber" aria-hidden="true" />
      {overview.your_week && <YourWeek week={overview.your_week} />}
      {overview.library_moment && <Moment moment={overview.library_moment} onPlay={feed.onPlay} onOpenAlbum={onOpenAlbum} />}
      {rotation.length > 0 && (
        <section aria-label="In Rotation">
          <Head title="In Rotation" tag="最近" />
          <div className="skp-shelf">
            {rotation.map((s) => (
              <button key={s.id} type="button" className="skp-shelf-card" onClick={(e) => { react("play", e.currentTarget); void feed.onPlay(s.id); }}>
                <Cover className="sk-cover--card" src={s.cover} trackId={s.id} alt="" />
                <strong>{s.title}</strong><span>{s.meta}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <SongList title="Rediscover" tag="再会" songs={rediscover} feed={feed} />
      <SongList title="For You" tag="おすすめ" songs={forYou} feed={feed} />
    </section>
  );
}

const Head = ({ title, tag }: { title: string; tag: string }) => (
  <header className="skp-section-head"><h2>{title}</h2><span lang="ja" className="sk-kicker">{tag}</span></header>
);

function YourWeek({ week }: { week: NonNullable<HomeOverview["your_week"]> }) {
  const cells: [string, string][] = [[week.formatted_time, "listened"], [String(week.track_count), "songs"], [String(week.artist_count), "artists"]];
  return (
    <section aria-label="Your Week">
      <Head title="Your Week" tag="今週" />
      <div className="skp-week">
        {cells.map(([value, label]) => <div key={label} className="sk-panel skp-week-cell"><strong>{value}</strong><span>{label}</span></div>)}
      </div>
    </section>
  );
}

function Moment({ moment, onPlay, onOpenAlbum }: {
  moment: NonNullable<HomeOverview["library_moment"]>; onPlay: Feed["onPlay"]; onOpenAlbum: (id: string) => void;
}) {
  const first = moment.first_track_id;
  return (
    <section className="sk-panel skp-moment" aria-label="Library Moment">
      <button type="button" className="skp-moment-open" onClick={() => onOpenAlbum(moment.album_id)}>
        <Cover className="sk-cover--thumb" src={moment.cover_art_path} trackId={first} alt="" />
        <span className="sk-track-text"><span className="sk-kicker">LIBRARY MOMENT</span><strong>{moment.album_title}</strong><span>{moment.subtitle}</span></span>
      </button>
      <button type="button" className="sk-button sk-button--primary sk-button--sm" disabled={!first}
        onClick={(e) => { react("play", e.currentTarget); if (first) void onPlay(first); }}>Play</button>
    </section>
  );
}

function SongList({ title, tag, songs, feed }: { title: string; tag: string; songs: Song[]; feed: Feed }) {
  if (!songs.length) return null;
  return (
    <section aria-label={title}>
      <Head title={title} tag={tag} />
      {songs.map((s) => {
        const queued = feed.queued.has(s.id);
        return (
          <div key={s.id} className="skp-row">
            <button type="button" className="skp-row-main" onClick={(e) => { react("play", e.currentTarget); void feed.onPlay(s.id); }}>
              <Cover className="sk-cover--thumb" src={s.cover} trackId={s.id} alt="" />
              <span className="sk-track-text"><strong>{s.title}</strong><span>{s.meta}</span></span>
            </button>
            <button type="button" className="sk-icon-plain" disabled={queued} aria-label={queued ? `${s.title} is queued` : `Queue ${s.title}`}
              onClick={(e) => { react("queue", e.currentTarget); void feed.onQueue(s.id); }}>
              {queued ? <Check size={18} /> : <ListPlus size={18} />}
            </button>
          </div>
        );
      })}
    </section>
  );
}
