import type { RecommendationNoticeValue } from "../../components/RecommendationNotice";
import { AppOverlays } from "../../components/layout/AppOverlays";
import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import type { AppSettings } from "../../types";
import { dispatchCommand } from "../../services/api";
import { useNavigationHistory } from "../useNavigationHistory";
import { useWindowShortcuts } from "./useWindowShortcuts";
import { useLoadAll } from "./useLoadAll";
import { useAccountSwitch } from "./useAccountSwitch";
import { useAuth } from "./useAuth";
import { useLibrary } from "./useLibrary";
import { useDownloadsSection } from "./useDownloadsSection";
import { useBackendEvents } from "./useBackendEvents";
import { useLikes } from "./useLikes";
import { usePlaylists } from "./usePlaylists";
import { useWishlist } from "./useWishlist";
import { useDownloads } from "./useDownloads";
import { useDiscoveryFeeds } from "./useDiscoveryFeeds";
import { usePlaybackControls } from "./usePlaybackControls";
import { useFlow } from "./useFlow";
import { useCollections } from "./useCollections";
import { useQueue } from "./useQueue";
import type { CollectionData } from "../../components/views/CollectionDetailView";
import { useInterfacePreference } from "../../presentation/useInterfacePreference";
import { linkableOrigin, type PlayingOrigin } from "../../playingOrigin";
import { usePlaybackState } from "./usePlaybackState";
import { useNotifications } from "./useNotifications";
import { usePromptDialog } from "./usePromptDialog";
import { useGlobalSearch } from "./useGlobalSearch";
import { useCefControl } from "./useCefControl";
import { useAppNavigation, archiveSurface, findLikedSongs } from "./useAppNavigation";
import { useNowPlayingArtwork, usePlaylistMembership } from "./useNowPlayingDetails";
import { useNeighbourTracks } from "./useNeighbourTracks";

/**
 * Everything the desktop shell needs from Kaze: navigation, library, playback,
 * Flow, likes, queue and overlays. Moved verbatim out of App.tsx so another shell
 * (the experimental Sakuga UI) can use the same state without the Spatial and
 * Brutalist presentation.
 */
export function useKazeApp(initialSettings: AppSettings) {
  // Navigation
  const { destination, navigate, reset: resetNavigation, updateDestination, back: navigateBack,
    forward: navigateForward, canGoBack, canGoForward,
  } = useNavigationHistory();
  const currentView = destination.view;
  const activeCollection = destination.collection;
  const isLyricsActive = destination.lyrics;
  // Collection edits and asynchronous hydration replace the current entry.
  const setActiveCollection = useCallback((value: React.SetStateAction<CollectionData | null>) => {
    updateDestination((current) => {
      const collection = typeof value === "function" ? value(current.collection) : value;
      return collection === current.collection ? current : { ...current, collection };
    });
  }, [updateDestination],
  );
  const setIsLyricsActive = useCallback((value: React.SetStateAction<boolean>) => {
    const lyrics = typeof value === "function" ? value(destination.lyrics) : value;
    navigate({ ...destination, lyrics });
  }, [destination, navigate],
  );

  // Home & Flow State
  const [recommendationNotice, setRecommendationNotice] = useState<RecommendationNoticeValue | null>(null);

  // Session identity & onboarding
  const {
    onboardingStatus, showOnboarding, setShowOnboarding,
    currentUser, setCurrentUser, userHydrated, currentUserIdRef, libraryAccountRef, userQueryRevision,
    isAuthModalOpen, setIsAuthModalOpen, afterAuthRef,
    fetchOnboardingStatus, fetchCurrentUser, handleLogin, handleSignUp, handleLogout,
  } = useAuth({ resetNavigation });
  const {
    notifications, toasts, unreadNotificationsCount, addAppNotification, dismissToast, markNotificationAsRead,
    markAllNotificationsAsRead, clearAllNotifications, deleteNotification,
  } = useNotifications();
  const { requestPrompt, promptDialog } = usePromptDialog();

  // Library & Content Data
  const {
    trackPage, albumPage, scoped, libraryScoped, tracks, setTracks, tracksRef, albums,
    settings, isScanning, setIsScanning,
    fetchTracks, fetchAlbums, fetchSettings, handleAddFolder, handleRemoveFolder, handleRescanLibrary,
  } = useLibrary({ userId: currentUser?.id || "default", destination, initialSettings, fetchOnboardingStatus });
  const interfacePreference = useInterfacePreference(settings);

  // Playback: transport state mirrored from the backend (no position ticks here).
  const {
    playbackState, setPlaybackState, loadingTrackId, setLoadingTrackId, queuedTrackIds, setQueuedTrackIds,
    queueEntries, setQueueEntries, playbackSessionId, playbackStateRevision, previousTrackRef,
    beginPlaybackLoading, endPlaybackLoading, fetchPlaybackState,
  } = usePlaybackState({ libraryAccountRef, tracksRef });

  const destinationRef = useRef(destination);
  destinationRef.current = destination;
  const { isOnline, isFullscreen, handleToggleFullscreen, handlePlayPauseRef } = useWindowShortcuts();

  // Playing Origin state: identifies where the current track is playing from
  const [playingOrigin, setPlayingOrigin] = useState<PlayingOrigin>(null);

  const {
    playlistRequest, membershipRequest, playlists, setPlaylists, playingPlaylistId, setPlayingPlaylistId, trackPlaylistMap, setTrackPlaylistMap, isPlaylistModalOpen, setIsPlaylistModalOpen, playlistModalTrack, setPlaylistModalTrack, fetchPlaylists, handleRefreshPlaylists, fetchTrackPlaylistMemberships, handleRenamePlaylist, handleDeletePlaylist, handleCreatePlaylist, handleToggleTrackInPlaylist, handleOpenAddToPlaylistModal, handleFetchPlaylistTracks, handleInspectJioSaavnPlaylist, handleSaveImportedPlaylist, handleSaveCollectionToPlaylists,
  } = usePlaylists({ libraryAccountRef, currentUser, setIsAuthModalOpen, activeCollection, setActiveCollection, addAppNotification, requestPrompt });

  const {
    wishlist, setWishlist, fetchWishlist, handleAddMissingToWishlist, handleAddToWishlist, handleUpdateWishlistStatus,
  } = useWishlist({ libraryAccountRef });
  const {
    downloads, setDownloads, fetchDownloads,
  } = useDownloads({ libraryAccountRef });

  const {
    handleStopOnlineAudio, handleStopTrack, handlePlayTrack, handlePlayOnlineTrack, handlePlayPause, handleNextTrack, handlePreviousTrack, handleSeek, handleVolumeChange, handleToggleMute, handleToggleRepeat, handleToggleShuffle, handlePlayPlaylist,
  } = usePlaybackControls({ playbackState, setPlaybackState, fetchPlaybackState, beginPlaybackLoading, endPlaybackLoading, tracks, addAppNotification, playlists, setPlayingPlaylistId, setPlayingOrigin });
  const {
    isLoadingCollectionTracks, handleOpenCollection, handlePlayDiscoveredCollection, handleOpenPlayingOrigin, handlePlayCollectionTrack, isPlayingThisCollection, isCollectionSaved, handlePlayAllCollection, handleShuffleCollection,
  } = useCollections({ navigate, destinationRef, activeCollection, setActiveCollection, setPlayingPlaylistId, playlists, playingOrigin, setPlayingOrigin, playbackState, setPlaybackState, fetchPlaybackState, beginPlaybackLoading, endPlaybackLoading, addAppNotification, handlePlayPause, handlePlayOnlineTrack, handleToggleShuffle, handleStopOnlineAudio });

  const {
    homeOverview, setHomeOverview, isHomeLoading, flowPendingAction, flowSteering, homeRequestRef, flowSessionRequestRef, fetchHomeOverview, fetchFlowSession, handleStartFlow, handleToggleFlowPlayback, handleFlowSteeringChange,
  } = useFlow({ libraryAccountRef, playbackState, fetchPlaybackState, onPlayPause: handlePlayPause, addAppNotification, setPlayingOrigin });

  useEffect(() => {
    if (currentView !== "home") return;
    const timer = setTimeout(() => { void fetchHomeOverview(); }, 250);
    return () => clearTimeout(timer);
  }, [currentView, playbackState.current_track?.id, currentUser?.id, fetchHomeOverview]);

  const {
    discoveryRequestRef, chartRequestRef, discoveryRecs, setDiscoveryRecs, worldTrending, setWorldTrending, isTrendingLoading, setIsTrendingLoading, trendingError, setTrendingError, fetchPersonalRecommendations, refreshTrending, refreshPersonalRecommendations, fetchDiscovery, fetchStatsOverview,
  } = useDiscoveryFeeds({ currentUserIdRef });

  useAccountSwitch(currentUser?.id, fetchDiscovery, {
    currentUserIdRef, discoveryRequestRef, chartRequestRef,
    clear: () => {
      setPlaylists([]); setTrackPlaylistMap({}); setWishlist([]); setDownloads([]); setHomeOverview(null);
      setRecommendationNotice(null); setDiscoveryRecs([]); setWorldTrending([]);
    },
    refetch: [fetchWishlist, fetchDownloads, fetchHomeOverview, fetchPlaylists, fetchTrackPlaylistMemberships],
  });

  afterAuthRef.current = async (title, message) => {
    addAppNotification("success", title, message);
    await fetchTracks();
    await fetchPlaylists();
    await fetchDiscovery(true);
  };

  // Initial load, in this order (again if a fetcher changes identity).
  useLoadAll([
    fetchOnboardingStatus, fetchPlaybackState, fetchTracks, fetchAlbums, fetchPlaylists, fetchTrackPlaylistMemberships,
    fetchWishlist, fetchDownloads, fetchDiscovery, fetchHomeOverview, fetchCurrentUser,
  ]);

  const { connectionError, retryConnection } = useBackendEvents({
    addAppNotification, chartRequestRef, currentUserIdRef, discoveryRequestRef, fetchAlbums, fetchCurrentUser, fetchDiscovery, fetchDownloads, fetchFlowSession, fetchHomeOverview, fetchOnboardingStatus, fetchPersonalRecommendations, fetchPlaybackState, fetchPlaylists, fetchTrackPlaylistMemberships, fetchTracks, fetchWishlist, flowSessionRequestRef, homeRequestRef, libraryAccountRef, membershipRequest, playbackSessionId, playbackStateRevision, playlistRequest, resetNavigation, setCurrentUser, setDiscoveryRecs, setDownloads, setHomeOverview, setIsPlaylistModalOpen, setIsScanning, setIsTrendingLoading, setLoadingTrackId, setPlaybackState, setPlayingOrigin, setPlayingPlaylistId, setPlaylistModalTrack, setPlaylists, setQueueEntries, setQueuedTrackIds, setRecommendationNotice, setTrackPlaylistMap, setTrendingError, setWishlist, setWorldTrending, tracksRef, userQueryRevision,
  });

  // --- Actions & Commands ---

  // Local Library and Kaze Downloads: each plays as its own ordered list.
  const { localPlayback, downloadsPlayback: kazeDownloadsPlayback, downloadsPage, downloadsListState } = useDownloadsSection({
    playbackState, fetchPlaybackState, beginPlaybackLoading, endPlaybackLoading, downloads, setPlayingOrigin,
    userId: currentUser?.id || "default", navigation: destination.view, query: destination.libraryQuery, downloadsDir: settings.downloads?.resolved_dir,
  });
  const { libraryShuffle, downloadsListActive, handleLibraryRowPlay, handleLibraryPlayAll, handleLibraryToggleShuffle } = localPlayback;

  const dismissRecommendationNotice = useCallback((notice: RecommendationNoticeValue) => {
    setRecommendationNotice(previous => previous === notice ? null : previous);
  }, []);
  const recommendationNoticeError = useCallback((message: string) => addAppNotification("error", "Couldn’t update recommendations", message), [addAppNotification]);
  const handleTasteSaved = useCallback(() => { void fetchPlaylists(); }, [fetchPlaylists]);

  useEffect(() => {
    handlePlayPauseRef.current = handlePlayPause;
  });

  const handleUnifiedPlayPause = handlePlayPause;

  const handleUnifiedSeek = handleSeek;

  const { likedPlaylistId, handleLike, handleRemoveFeedback, handleLikeOnline, handleToggleCollectionLike } = useLikes({
    activeCollection, setActiveCollection, addAppNotification, fetchPlaylists, fetchTrackPlaylistMemberships, setPlaybackState, setTrackPlaylistMap, setTracks, trackPlaylistMap, tracks, playlists,
  });

  const {
    handleEnqueueTrack, handleEnqueueRecommendation, handlePlayQueueIndex, handleDequeueTrack, handleClearQueue,
  } = useQueue({ queuedTrackIds, setQueuedTrackIds, addAppNotification });

  const {
    statsRefreshTrigger, handleSelectView, handleSelectSidebarPlaylist, handleOpenQueue, handleOpenNowPlaying,
    handleHomeDiscover, handleSearchLibrary, handleSelectAlbum,
  } = useAppNavigation({ navigate, updateDestination, handleOpenCollection, handleToggleFullscreen, albums, libraryMoment: homeOverview?.library_moment });
  const refreshAll = useCallback(
    () => Promise.allSettled([fetchDiscovery(true), fetchHomeOverview(), fetchTracks(), fetchAlbums()]),
    [fetchDiscovery, fetchHomeOverview, fetchTracks, fetchAlbums],
  );
  const {
    globalSearchQuery, setGlobalSearchQuery, isGlobalSearching, isGlobalRefreshing, currentSearchResults, setGlobalSearchResults,
    handleInitiateDirectDownloadSearch, handleGlobalOnlineSearch, handleGlobalClearSearch, handleGlobalRefresh,
  } = useGlobalSearch({ destination, navigate, updateDestination, tracks, addAppNotification, refreshAll, mobile: interfacePreference.style === "mobile" });
  useCefControl({ setGlobalSearchQuery, handleGlobalOnlineSearch });

  // Onboarding completion
  const handleCompleteOnboarding = async (
    folders: string[],
    startScan: boolean,
  ) => {
    await dispatchCommand({
      command: "CompleteOnboarding",
      payload: { music_folders: folders, start_scan: startScan },
    });
    setShowOnboarding(false);
    fetchOnboardingStatus();
    if (startScan) {
      setIsScanning(true);
      fetchTracks();
    }
  };

  const activePlayingTitle =
    playbackState.current_track?.title || "No Track Selected";
  const activePlayingArtist = playbackState.current_track?.artist_name || "";
  const activePlayingTrackId = playbackState.current_track?.id;
  const activePlayingDuration =
    playbackState.duration_secs ?? 0;
  const activePlayingArtwork = useNowPlayingArtwork({ track: playbackState.current_track, tracks, activeCollection, discoveryRecs, albums });
  const artworkSources = useMemo(() => ({ tracks, activeCollection, discoveryRecs, worldTrending, albums }), [tracks, activeCollection, discoveryRecs, worldTrending, albums]);
  const { previousTrack, nextTrack: nextQueuedTrack } = useNeighbourTracks({
    current: playbackState.current_track, currentArtwork: activePlayingArtwork,
    previous: previousTrackRef.current, queueEntries, sources: artworkSources,
  });
  const { likedTrackIds, isCurrentTrackLiked, regularPlaylistIds, regularTrackPlaylistMap, isCurrentTrackInPlaylist } = usePlaylistMembership({
    track: playbackState.current_track, tracks, playlists, trackPlaylistMap, likedPlaylistId,
  });

  const likedSongs = findLikedSongs(playlists);
  const handleHomeLiked = useCallback(() => { if (likedSongs) handleSelectSidebarPlaylist(likedSongs); }, [likedSongs, handleSelectSidebarPlaylist]);
  const { isArchiveLiked, isArchiveSurface } = archiveSurface({
    brutalist: interfacePreference.style === "brutalist", activeCollection, likedSongs, currentView, isLyricsActive,
  });
  const libraryTrackCount = libraryScoped ? tracks.length : trackPage.total;
  const archiveCount = isArchiveLiked
    ? activeCollection?.tracks?.length ?? likedSongs?.track_count ?? 0
    : currentView === "albums" ? albumPage.total
      : currentView === "playlists" ? regularPlaylistIds.size
        : currentView === "downloads" ? downloadsPage.total : libraryTrackCount;
  const toolbarSearch = useMemo(() => ({
    query: globalSearchQuery, setQuery: setGlobalSearchQuery, onSearch: handleGlobalOnlineSearch, onRefresh: handleGlobalRefresh,
    isSearching: isGlobalSearching, isRefreshing: isGlobalRefreshing,
  }), [globalSearchQuery, setGlobalSearchQuery, handleGlobalOnlineSearch, handleGlobalRefresh, isGlobalSearching, isGlobalRefreshing]);
  const toolbarCounts = useMemo(() => ({
    albums: albumPage.total, tracks: currentView === "downloads" ? downloadsPage.total : libraryTrackCount, archive: archiveCount,
  }), [albumPage.total, currentView, downloadsPage.total, libraryTrackCount, archiveCount]);

  const handleDeckFlow = useCallback(() => {
    if (homeOverview?.flow_session?.is_active) void handleToggleFlowPlayback();
    else void handleStartFlow(flowSteering);
  }, [homeOverview?.flow_session?.is_active, handleToggleFlowPlayback, handleStartFlow, flowSteering]);
  // The player links back only to the collection the playing song came from.
  const openableOrigin = linkableOrigin(playingOrigin, playbackState.current_track, settings.downloads?.resolved_dir);
  const toggleLyrics = useCallback(() => setIsLyricsActive((prev) => !prev), [setIsLyricsActive]);
  const toggleFullscreen = useCallback(() => handleToggleFullscreen(), [handleToggleFullscreen]);
  const closeFullscreen = useCallback(() => handleToggleFullscreen(false), [handleToggleFullscreen]);
  // Props both players share (the bar/deck and the full-screen view).
  const playerProps = {
    playbackState,
    isLoading: loadingTrackId !== null || !!playbackState.is_buffering,
    currentTrack: playbackState.current_track,
    coverArtUrl: activePlayingArtwork,
    onOpenQueue: handleOpenQueue,
    onPlayPause: handleUnifiedPlayPause,
    onNext: handleNextTrack,
    onPrevious: handlePreviousTrack,
    onSeek: handleUnifiedSeek,
    onVolumeChange: handleVolumeChange,
    onToggleMute: handleToggleMute,
    onToggleRepeat: handleToggleRepeat,
    onLike: handleLike,
    onLikeOnline: handleLikeOnline,
    isOnlineLiked: isCurrentTrackLiked,
    onRemoveFeedback: handleRemoveFeedback,
    isInPlaylist: isCurrentTrackInPlaylist,
    onOpenAddToPlaylist: handleOpenAddToPlaylistModal,
    originName: openableOrigin?.name,
    isLyricsActive,
    onToggleLyrics: toggleLyrics,
  };
  const viewContext = {
    isLyricsActive, isFullscreen, activePlayingTrackId, activePlayingArtist, activePlayingTitle, activePlayingDuration,
    handleUnifiedSeek, activeCollection, isArchiveLiked, isLoadingCollectionTracks, loadingTrackId, navigateBack,
    navigate, destination, handlePlayCollectionTrack, handlePlayAllCollection, handleShuffleCollection,
    handleAddToWishlist, handleSaveCollectionToPlaylists, playbackState, isPlayingThisCollection,
    isCollectionSaved, regularTrackPlaylistMap, regularPlaylistIds, handleOpenAddToPlaylistModal,
    handleRenamePlaylist, handleDeletePlaylist, likedTrackIds, handleToggleCollectionLike, queuedTrackIds,
    handleEnqueueRecommendation, currentView, homeOverview, isHomeLoading, flowPendingAction, fetchHomeOverview,
    handleStartFlow, handleUnifiedPlayPause, handleToggleFlowPlayback, activePlayingArtwork, previousTrackRef, previousTrack,
    nextQueuedTrack, handlePreviousTrack, handleNextTrack, handlePlayTrack, handleEnqueueTrack,
    handleSelectAlbum, flowSteering, handleFlowSteeringChange, handleHomeDiscover, tracks, libraryScoped,
    trackPage, scoped, handleLibraryRowPlay, handleLibraryPlayAll, downloadsListActive, libraryShuffle,
    handleLibraryToggleShuffle, handleLike, handleRemoveFeedback, handleRescanLibrary, handleSearchLibrary,
    albums, albumPage, playlists, currentUser, setIsAuthModalOpen, playingPlaylistId, handlePlayPlaylist,
    handleCreatePlaylist, handleRefreshPlaylists, handleInspectJioSaavnPlaylist, handleSaveImportedPlaylist,
    handleAddMissingToWishlist, handleInitiateDirectDownloadSearch, handleFetchPlaylistTracks,
    handleOpenCollection, discoveryRecs, worldTrending, isTrendingLoading, trendingError, refreshTrending,
    refreshPersonalRecommendations, handlePlayOnlineTrack, handleStopTrack, handlePlayDiscoveredCollection,
    downloads, globalSearchQuery, setGlobalSearchQuery, currentSearchResults, setGlobalSearchResults,
    isGlobalSearching, handleGlobalOnlineSearch, handleGlobalClearSearch, interfacePreference, queueEntries,
    handlePlayQueueIndex, handleDequeueTrack, handleClearQueue,
    fetchDownloads, settings, downloadsPage, kazeDownloadsPlayback, downloadsListState,
    wishlist, handleUpdateWishlistStatus, notifications, clearAllNotifications, deleteNotification,
    markAllNotificationsAsRead, markNotificationAsRead, fetchStatsOverview, statsRefreshTrigger, setCurrentUser,
    handleTasteSaved, handleLogout, onboardingStatus, handleAddFolder, handleRemoveFolder, fetchSettings,
    isScanning,
  };
  const userKey = currentUser?.id || "default";
  const mobileDeck = {
    flowActive: !!homeOverview?.flow_session?.is_active,
    onToggleFlow: handleDeckFlow,
    onOpenOrigin: openableOrigin ? handleOpenPlayingOrigin : undefined,
    notify: addAppNotification,
  };
  const overlays = (
    <AppOverlays
      userKey={userKey}
      mobile={interfacePreference.style === "mobile"}
      toasts={{ toasts, onDismiss: dismissToast }}
      playlistModal={{
        isOpen: isPlaylistModalOpen,
        onClose: () => { setIsPlaylistModalOpen(false); setPlaylistModalTrack(null); },
        track: playlistModalTrack,
        playlists: playlists.filter((p) => p.is_smart_mix === 0 && p.name !== "Liked Songs"),
        trackPlaylistIds: (playlistModalTrack && regularTrackPlaylistMap[playlistModalTrack.id]) || [],
        onTogglePlaylist: handleToggleTrackInPlaylist,
        onCreatePlaylist: handleCreatePlaylist,
      }}
      auth={{ open: isAuthModalOpen, onClose: () => setIsAuthModalOpen(false), onLogin: handleLogin, onSignUp: handleSignUp }}
      recommendationNotice={recommendationNotice ? { notice: recommendationNotice, onDismiss: dismissRecommendationNotice, onError: recommendationNoticeError } : null}
      setupGate={{ ready: userHydrated && !!onboardingStatus?.completed && !showOnboarding, onSaved: handleTasteSaved }}
      onboarding={showOnboarding && onboardingStatus ? { defaultMusicDir: onboardingStatus.default_music_dir, onComplete: handleCompleteOnboarding } : null}
      promptDialog={promptDialog}
    />
  );
  return {
    activeCollection, albums, canGoBack, canGoForward, closeFullscreen, connectionError, currentUser, currentView, destination, handleDeckFlow, handleHomeLiked, handleOpenNowPlaying, handleOpenPlayingOrigin, handlePlayQueueIndex, handleSelectAlbum, handleSelectView, handleToggleFullscreen, homeOverview, interfacePreference, isArchiveLiked, isArchiveSurface, isFullscreen, isLyricsActive, isOnline, likedSongs, mobileDeck, navigateBack, navigateForward, nextQueuedTrack, openableOrigin, overlays, playbackState, playerProps, previousTrack, queueEntries, retryConnection, toggleFullscreen, toolbarCounts, toolbarSearch, tracks, unreadNotificationsCount, viewContext,
  };
}

export type KazeApp = ReturnType<typeof useKazeApp>;
