use serde::{Deserialize, Serialize};

/// Time windows for aggregation and rankings.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TimeWindow {
    Today,
    Last7Days,
    Last30Days,
    Last6Months,
    LastYear,
    AllTime,
}

/// Entity types for ranking.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RankingEntity {
    Tracks,
    Artists,
    Albums,
    Genres,
}

/// Queries represent read-only requests for state or data.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "query", content = "payload")]
pub enum Query {
    GetRecommendationSetup,
    GetOnboardingStatus,
    GetLibraryOverview,
    GetTracks {
        offset: u32,
        limit: u32,
        sort_by: Option<String>,
        ascending: bool,
    },
    /// `scope`: "local" (your folders), "downloads" (Kaze folder) or absent (all).
    GetLibraryTracksPage {
        offset: u32,
        limit: u32,
        #[serde(default)]
        scope: Option<String>,
    },
    GetLibraryAlbumsPage {
        offset: u32,
        limit: u32,
        #[serde(default)]
        scope: Option<String>,
    },
    GetTrackById {
        track_id: String,
    },
    GetArtists {
        offset: u32,
        limit: u32,
    },
    GetAlbums {
        offset: u32,
        limit: u32,
    },
    GetAlbumDetails {
        album_id: String,
    },
    GetPlaylists,
    GetPlaylistTracks {
        playlist_id: String,
    },
    SearchLibrary {
        query_text: String,
        limit: u32,
    },
    GetTopRankings {
        window: TimeWindow,
        entity: RankingEntity,
        limit: u32,
    },
    GetRecommendationFeedback,
    GetEntityFeedback,
    GetTasteProfile,
    GetSmartMixes,
    RefreshSmartMixes,
    GetLocalRecommendations {
        limit: u32,
    },
    GetDiscoveryRecommendations {
        limit: u32,
        #[serde(default)]
        force_refresh: Option<bool>,
    },
    GetCachedWorldTrending {
        limit: u32,
    },
    GetWorldTrending {
        limit: u32,
        #[serde(default)]
        force_refresh: Option<bool>,
    },
    GetChartSongs {
        chart_id: String,
        limit: u32,
    },
    GetWishlist,
    GetDownloads {
        status_filter: Option<String>,
        limit: u32,
    },
    GetSettings,
    GetCharts,
    RefreshCharts,
    GetLanguageCharts {
        language: String,
        #[serde(default)]
        force_refresh: Option<bool>,
    },
    SearchMobileCatalog {
        query: String,
        #[serde(default)]
        limit: Option<u32>,
    },
    GetTasteArtists {
        #[serde(default)]
        languages: Vec<String>,
        #[serde(default)]
        artist: Option<String>,
    },
    GetPlaybackState,
    ImportJioSaavnPlaylist {
        url_or_id: String,
    },
    SearchOnlineMusic {
        query: String,
        #[serde(default)]
        provider: Option<String>,
        #[serde(default)]
        limit: Option<u32>,
    },
    GetTrackCoverArt {
        track_id: String,
    },
    GetTrackPlaylistMemberships,
    /// Measured tempo of a local track (Sakuga's beat pulse). Optional result.
    GetTrackTempo {
        track_id: String,
    },
    GetTrackLyrics {
        #[serde(default)]
        track_id: Option<String>,
        artist: String,
        title: String,
        #[serde(default)]
        duration_secs: Option<f64>,
    },
    GetStatsOverview {
        #[serde(default)]
        year: Option<i32>,
        #[serde(default)]
        month: Option<u32>,
    },
    GetCurrentUser,
    GetCloudSyncStatus,
    GetSessionState,
    ListSessions,
    GetProfile,
    GetAvatar {
        #[serde(default)]
        user_id: Option<String>,
    },
    GetRemoteAudioCacheStats,
    GetHomeOverview,
    GetFlowQueue {
        #[serde(default)]
        familiarity_ratio: Option<f64>,
        #[serde(default)]
        limit: Option<u32>,
        #[serde(default)]
        exclude_track_ids: Option<Vec<String>>,
    },
    GetFlowTrackReason {
        track_id: String,
    },
    GetFlowSession,
}

/// Query response wrapper.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "data")]
pub enum QueryResponse {
    RecommendationSetup(crate::recommendations::setup::RecommendationSetup),
    OnboardingStatus {
        completed: bool,
        default_music_dir: String,
        configured_folders: Vec<serde_json::Value>,
    },
    Tracks(Vec<serde_json::Value>),
    LibraryTracksPage(serde_json::Value),
    LibraryAlbumsPage(serde_json::Value),
    Charts(Vec<serde_json::Value>),
    MobileCatalogSearch(serde_json::Value),
    TasteArtists(Vec<String>),
    Track(Option<serde_json::Value>),
    Artists(Vec<serde_json::Value>),
    Albums(Vec<serde_json::Value>),
    AlbumDetails(serde_json::Value),
    Playlists(Vec<serde_json::Value>),
    PlaylistTracks(Vec<serde_json::Value>),
    Rankings(Vec<serde_json::Value>),
    RecommendationFeedback(Vec<String>),
    EntityFeedback(Vec<crate::recommendations::entity_feedback::EntityFeedbackRow>),
    TasteProfile(serde_json::Value),
    SmartMixes(Vec<serde_json::Value>),
    Recommendations(Vec<serde_json::Value>),
    SearchResults(Vec<serde_json::Value>),
    PlaybackState(serde_json::Value),
    Settings(serde_json::Value),
    Wishlist(Vec<serde_json::Value>),
    DiscoveryRecommendations(Vec<serde_json::Value>),
    Downloads(Vec<serde_json::Value>),
    JioSaavnPlaylistImport(serde_json::Value),
    CoverArt(Option<String>),
    TrackPlaylistMemberships(serde_json::Value),
    Lyrics(Option<serde_json::Value>),
    TrackTempo(Option<f64>),
    StatsOverview(serde_json::Value),
    CurrentUser(Option<serde_json::Value>),
    CloudSyncStatus(serde_json::Value),
    SessionState(serde_json::Value),
    Sessions(Vec<serde_json::Value>),
    Profile(Option<serde_json::Value>),
    Avatar(Option<String>),
    RemoteAudioCacheStats {
        total_size_bytes: u64,
        file_count: usize,
        max_size_bytes: u64,
        partial_file_count: usize,
    },
    HomeOverview(serde_json::Value),
    FlowQueue(Vec<serde_json::Value>),
    FlowTrackReason(Option<crate::recommendations::FlowExplanation>),
    FlowSession(Option<serde_json::Value>),
    Empty,
}
