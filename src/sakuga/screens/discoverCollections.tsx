import { memo, useCallback, useEffect, useState } from "react";
import { Play } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import type { CollectionData } from "../../components/views/CollectionDetailView";
import type { Playlist } from "../../types";
import { executeQuery } from "../../services/api";
import { CardGrid } from "../CardGrid";
import { Cover } from "../parts";
import { Skeleton } from "../loaders";
import { react } from "../fx";

type Chart = { id: string; title: string; image?: string };

/** Top charts from the backend; `refresh` asks it to fetch fresh ones. */
export function useCharts() {
  const [charts, setCharts] = useState<Chart[] | null>(null);
  const load = useCallback(async (force = false) => {
    try {
      const result = await executeQuery({ query: force ? "RefreshCharts" : "GetCharts" });
      setCharts(Array.isArray(result.data) ? (result.data as Chart[]) : []);
    } catch {
      setCharts((v) => v ?? []);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { charts, refresh: () => load(true) };
}

export const chartCollection = (chart: Chart): CollectionData => ({
  id: `jiosaavn:playlist:${chart.id}`, type: "chart", title: chart.title, subtitle: "Top songs", tag: "TOP CHART", cover_art_url: chart.image,
});

/** Smart mixes the backend made for this account, one per name. */
export function smartMixes(playlists: Playlist[]): Playlist[] {
  const seen = new Set<string>();
  return playlists.filter((p) => {
    const key = p.name.trim().toLowerCase();
    if (p.is_smart_mix !== 1 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const mixCollection = (mix: Playlist): CollectionData => ({
  id: mix.id, type: "mix", title: mix.name, subtitle: mix.description || mix.generation_reason || "Made for you",
  tag: "SMART MIX", playlistId: mix.id, cover_art_url: mix.cover_art_url,
});

type Card = { key: string; title: string; sub: string; cover?: string | null; trackId?: string; open: () => void; play: () => void };

/** A cover card that opens on click, with a play button on hover. */
const CollectionCard = memo(function CollectionCard({ card }: { card: Card }) {
  return (
    <div className="sk-playlist-card">
      <button type="button" className="sk-playlist-open" aria-label={`Open ${card.title}`} onClick={(e) => { react("select", e.currentTarget); card.open(); }}>
        <Cover className="sk-cover--card" src={card.cover} trackId={card.trackId} alt="" />
        <strong>{card.title}</strong>
        <span>{card.sub}</span>
      </button>
      <button type="button" className="sk-card-play" aria-label={`Play ${card.title}`} onClick={(e) => { react("play", e.currentTarget); card.play(); }}>
        <Play size={20} />
      </button>
    </div>
  );
});

const mixCard = (c: AppViewsContext) => (mix: Playlist): Card => ({
  key: mix.id, title: mix.name, sub: mix.description || `${mix.track_count ?? 0} songs`, cover: mix.cover_art_url, trackId: mix.first_track_id,
  open: () => c.handleOpenCollection(mixCollection(mix)), play: () => void c.handlePlayPlaylist(mix.id),
});

export function MixesGrid({ c }: { c: AppViewsContext }) {
  const cards = smartMixes(c.playlists).map(mixCard(c));
  return <CardGrid items={cards} label="Smart mixes" card={(card) => <CollectionCard key={card.key} card={card} />}
    empty={<p className="sk-empty">Your mixes are getting ready. Try Refresh, or set your music taste in Settings.</p>} />;
}

export function ChartsGrid({ c, charts }: { c: AppViewsContext; charts: Chart[] | null }) {
  const cards: Card[] = (charts || []).map((chart) => ({
    key: chart.id, title: chart.title, sub: "Top songs", cover: chart.image,
    open: () => c.handleOpenCollection(chartCollection(chart)), play: () => void c.handlePlayDiscoveredCollection(chartCollection(chart)),
  }));
  return <CardGrid items={cards} label="Charts" card={(card) => <CollectionCard key={card.key} card={card} />}
    empty={charts === null ? <Skeleton rows={8} variant="cards" label="Loading charts" /> : <p className="sk-empty">No charts right now. Try Refresh.</p>} />;
}

/** The Smart mixes strip on For you (Figma "Discover — Charts & Mixes"). At most a dozen, so not windowed. */
export function MixesStrip({ c, onAll }: { c: AppViewsContext; onAll: () => void }) {
  const cards = smartMixes(c.playlists).slice(0, 12).map(mixCard(c));
  if (!cards.length) return null;
  return (
    <section className="sk-panel sk-mix-strip" aria-label="Smart mixes">
      <header className="sk-feed-section-head">
        <h3>Smart mixes</h3><span lang="ja" className="sk-kicker">ミックス</span>
        <span className="sk-spacer" />
        <button type="button" className="sk-link" onClick={onAll}>See all</button>
      </header>
      <div className="sk-shelf">{cards.map((card) => <CollectionCard key={card.key} card={card} />)}</div>
    </section>
  );
}
