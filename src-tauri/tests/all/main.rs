//! Every Rust integration test, built as one test program.
//!
//! Each file in `tests/` used to become its own program, and each program linked
//! the whole backend and all its libraries again: 47 links of ~520 MB. As modules
//! of one program they link once. Run one file's tests by name, for example
//! `cargo test --test all online_like_tests`.

mod active_scoring_tests;
mod archive_playback_tests;
mod artist_similarity_tests;
mod audio_features_tests;
mod auth_recovery_tests;
mod cache_tests;
mod cloud_device_stats_tests;
mod cloud_partial_listen_tests;
mod cloud_recording_tests;
mod cloud_sync_tests;
mod context_taste_tests;
mod daily_cluster_tests;
mod discovery_tests;
mod download_folder_tests;
mod download_tests;
mod entity_feedback_tests;
mod exploration_tests;
mod flow_online_tests;
mod flow_tests;
mod foundation_tests;
mod history_tests;
mod jiosaavn_live_tests;
mod jiosaavn_tests;
mod library_paging_tests;
mod library_tests;
mod lifecycle_tests;
mod listening_engagement_tests;
mod local_rating_tests;
mod migration_guard_tests;
mod online_like_tests;
mod playback_restore_tests;
mod playback_tests;
mod playlist_uniqueness_tests;
mod progressive_stream_tests;
mod provider_tests;
mod queue_priority_tests;
mod recommendation_feedback_tests;
mod recommendation_language_tests;
mod recommendation_setup_tests;
mod recommendation_tests;
mod scoring_snapshot_tests;
mod source_resolution_tests;
mod statistics_audit_tests;
mod stats_and_account_tests;
mod stats_integrity_tests;
mod taste_saturation_tests;
