import "./App.css";
import { useRouteScroll } from "./presentation/useRouteScroll";
import { ViewMemoryProvider } from "./presentation/ViewMemory";
import { useVisualActivity } from "./presentation/useVisualActivity";
import { usePointerFocus } from "./presentation/usePointerFocus";
import { useHorizontalDrag } from "./presentation/useHorizontalDrag";
import React, { useRef, Suspense, lazy } from "react";
import type { AppSettings } from "./types";
import { SpatialNavigation } from "./presentation/SpatialNavigation";
import { NowPlayingBar } from "./components/NowPlayingBar";
import { AppToolbar } from "./components/layout/AppToolbar";
import { AppViews } from "./components/layout/AppViews";
import { InterfaceContext } from "./presentation/InterfaceContext";
import { useKazeApp } from "./hooks/app/useKazeApp";
import "./presentation/interfaces.css";
import "./presentation/spatial.css";
import "./presentation/familiarity-dial.css";
import "./presentation/spatial-preview.css";
import "./presentation/brutalist.css";
import "./presentation/pc-motion.css";
import "./presentation/pc-loading.css";
import "./presentation/responsive.css";
import { BrutalistNavigation } from "./presentation/BrutalistNavigation";
import { BrutalistDeck } from "./presentation/BrutalistDeck";

// Lazy-loaded secondary views and modals to reduce initial memory and JS bundle overhead
// The phone interface is its own chunk: the PC never downloads or parses it.
const MobileApp = lazy(() => import("./presentation/mobile/MobileApp").then((m) => ({ default: m.MobileApp })));
const FullScreenPlayerView = lazy(() => import("./components/views/FullScreenPlayerView").then((m) => ({ default: m.FullScreenPlayerView,
  })),
);

export const App: React.FC<{ initialSettings: AppSettings }> = ({ initialSettings }) => {
  const {
    activeCollection, albums, canGoBack, canGoForward, closeFullscreen, connectionError, currentUser, currentView,
    destination, handleDeckFlow, handleHomeLiked, handleOpenNowPlaying, handleOpenPlayingOrigin, handlePlayQueueIndex,
    handleSelectAlbum, handleSelectView, handleToggleFullscreen, homeOverview, interfacePreference, isArchiveLiked,
    isArchiveSurface, isFullscreen, isLyricsActive, isOnline, likedSongs, mobileDeck, navigateBack, navigateForward,
    nextQueuedTrack, openableOrigin, overlays, playbackState, playerProps, previousTrack, queueEntries, retryConnection,
    toggleFullscreen, toolbarCounts, toolbarSearch, tracks, unreadNotificationsCount, viewContext,
  } = useKazeApp(initialSettings);
  const mainScrollRef = useRef<HTMLElement>(null);
  useRouteScroll(mainScrollRef, destination);
  useVisualActivity(mainScrollRef);
  usePointerFocus();
  useHorizontalDrag();
  if (interfacePreference.style === "mobile") {
    return <Suspense fallback={null}><MobileApp c={viewContext} player={playerProps} overlays={overlays} deck={mobileDeck} /></Suspense>;
  }
  const MainPlayer = interfacePreference.style === "brutalist" ? BrutalistDeck : NowPlayingBar;
  return (
    <InterfaceContext.Provider value={interfacePreference.style}>
      <div
        className="app-container kaze-interface"
        data-interface={interfacePreference.style}
      >
        {interfacePreference.style === "brutalist" && <BrutalistNavigation view={currentView} onNavigate={handleSelectView} />}
        {connectionError && <div className="connection-error" role="alert">Player connection lost. <button onClick={() => retryConnection.current()}>Retry connection</button></div>}
        <div className="app-body">
          {/* Left Sidebar Navigation */}
          {interfacePreference.style === "spatial" && <SpatialNavigation
            currentView={currentView}
            currentUser={currentUser}
            onSelectView={handleSelectView}
            unreadNotificationsCount={unreadNotificationsCount}
          />}

          {/* Main Content Area */}
          <main ref={mainScrollRef} className="main-content" data-view={currentView}
            data-library-surface={isArchiveSurface ? "true" : undefined}
            data-lyrics-active={isLyricsActive ? "true" : undefined}
            data-fixed-stage={!activeCollection && !isLyricsActive && (currentView === "discovery" || currentView === "now_playing") ? "true" : undefined}>
            <AppToolbar
              style={interfacePreference.style} currentView={currentView} collectionTitle={activeCollection?.title}
              hasCollection={!!activeCollection} isLyricsActive={isLyricsActive} isOnline={isOnline}
              isArchiveLiked={isArchiveLiked} isArchiveSurface={isArchiveSurface}
              canGoBack={canGoBack} canGoForward={canGoForward} onBack={navigateBack} onForward={navigateForward}
              onNavigate={handleSelectView} onLiked={likedSongs ? handleHomeLiked : undefined}
              unread={unreadNotificationsCount} search={toolbarSearch} counts={toolbarCounts}
            />

            <ViewMemoryProvider>
            <Suspense fallback={null}>
              <AppViews c={viewContext} />
            </Suspense>
            </ViewMemoryProvider>
          </main>
        </div>

        {/* Bottom Sticky Player Bar (Unified for local music & online streams) */}
        <MainPlayer
          {...playerProps}
          flowActive={!!homeOverview?.flow_session?.is_active}
          onToggleFlow={handleDeckFlow}
          entries={queueEntries}
          tracks={tracks}
          onPlayIndex={handlePlayQueueIndex}
          currentUser={currentUser}
          view={currentView}
          onNavigate={handleSelectView}
          onOpenNowPlaying={handleOpenNowPlaying}
          onOpenOrigin={openableOrigin ? handleOpenPlayingOrigin : undefined}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
        />

        {/* Full Screen Player View (matching user uploaded images) */}
        <Suspense fallback={null}>
          {isFullscreen && (
            <FullScreenPlayerView
              {...playerProps}
              brutalist={interfacePreference.style === "brutalist" ? { entries: queueEntries, tracks, onPlayIndex: handlePlayQueueIndex, currentUser, view: currentView, onNavigate: handleSelectView, flowActive: !!homeOverview?.flow_session?.is_active, onToggleFlow: handleDeckFlow, albumId: albums.find(a => a.title === playbackState.current_track?.album_title && a.artist_name === playbackState.current_track?.artist_name)?.id, onOpenAlbum: handleSelectAlbum } : undefined}
              onOpenNowPlaying={() => { handleToggleFullscreen(false); handleOpenNowPlaying(); }}
              previousTrack={previousTrack}
              nextTrack={nextQueuedTrack}
              onToggleFullscreen={closeFullscreen}
              onOpenOrigin={openableOrigin ? () => { handleToggleFullscreen(false); handleOpenPlayingOrigin(); } : undefined}
            />
          )}

        </Suspense>

        {overlays}
      </div>
    </InterfaceContext.Provider>
  );
};
