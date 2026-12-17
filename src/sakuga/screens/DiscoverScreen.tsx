import { memo, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { AppViewsContext } from "../../components/layout/appViews/context";
import { executeQuery } from "../../services/api";
import { SkButton } from "../parts";
import { react } from "../fx";
import { RecList } from "./RecList";
import { SearchScreen } from "./SearchScreen";
import { ChartsGrid, MixesGrid, MixesStrip, useCharts } from "./discoverCollections";

type Tab = "for_you" | "trending" | "charts" | "mixes";
const TABS: readonly [Tab, string][] = [["for_you", "For you"], ["trending", "Trending"], ["charts", "Charts"], ["mixes", "Mixes"]];

/** Discover: search results when searching, otherwise For you (with smart mixes), Trending, Charts and Mixes. */
export const DiscoverScreen = memo(function DiscoverScreen({ c }: { c: AppViewsContext }) {
  const [tab, setTab] = useState<Tab>("for_you");
  const charts = useCharts();
  const searching = c.destination.searchQuery;
  const refresh = () => {
    if (tab === "charts") return void charts.refresh();
    if (tab === "mixes") return void executeQuery({ query: "RefreshSmartMixes" }).then(() => c.handleRefreshPlaylists());
    if (tab === "trending") return void c.refreshTrending();
    void c.refreshPersonalRecommendations(true);
  };
  if (searching) return <SearchScreen c={c} query={searching} />;
  return (
    <div className="sk-screen sk-discover">
      <header className="sk-screen-head">
        <h1>Discover</h1>
        <div className="sk-row-actions">
          <div className="sk-subtabs" role="tablist" aria-label="Discover">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" role="tab" className="sk-subtab" aria-selected={tab === id}
                onClick={(e) => { if (tab !== id) react("tab", e.currentTarget); setTab(id); }}>{label}</button>
            ))}
          </div>
          <SkButton size="sm" icon aria-label="Refresh" onClick={refresh} fx="press"><RefreshCw size={16} /></SkButton>
        </div>
      </header>
      {tab === "for_you" && (
        <div className="sk-discover-stack">
          <RecList c={c} title="For you" items={c.discoveryRecs} loading={false} empty="Play a few songs and Kaze will suggest more." />
          <MixesStrip c={c} onAll={() => setTab("mixes")} />
        </div>
      )}
      {tab === "trending" && <RecList c={c} title="Trending" items={c.worldTrending} loading={c.isTrendingLoading} empty={c.trendingError || "Nothing trending right now."} />}
      {tab === "charts" && <section className="sk-playlist-grid" aria-label="Charts"><ChartsGrid c={c} charts={charts.charts} /></section>}
      {tab === "mixes" && <section className="sk-playlist-grid" aria-label="Smart mixes"><MixesGrid c={c} /></section>}
    </div>
  );
});
