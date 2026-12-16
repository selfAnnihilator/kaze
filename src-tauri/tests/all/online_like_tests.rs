//! Online songs share the one like path: Liked Songs, the song's rating and the
//! cloud tombstone that keeps an unlike from coming back on the next sync.
//! `SetSongLiked` is the one call the app makes: idempotent, atomic, and safe
//! while other parts of the app write to the database at the same time.

use music_player_backend::recommendations::mixes::OnlineTrackInput;
use music_player_backend::{
    config::AppConfig,
    core::{Command, CommandResponse, CoreProcessor},
    database::{create_in_memory_pool, init_db_pool},
    playback::backend::MockAudioBackend,
    recommendations::mixes::ensure_online_track,
};
use sqlx::SqlitePool;

async fn online_song(pool: &SqlitePool, id: &str) {
    ensure_online_track(
        pool,
        &OnlineTrackInput {
            id,
            title: "Song",
            artist: Some("Artist"),
            album: Some("Album"),
            duration_secs: Some(180.0),
            cover_art_url: None,
            preview_url: None,
        },
    )
    .await
    .unwrap();
}

async fn core(pool: &SqlitePool, temp: &tempfile::TempDir) -> CoreProcessor {
    let mut config = AppConfig::default_with_dirs();
    config.cache_dir = temp.path().join("cache");
    config.downloads.download_dir = Some(temp.path().join("Kaze"));
    CoreProcessor::new_with_backend(pool.clone(), config, Box::new(MockAudioBackend::new()))
}

async fn liked_id(core: &CoreProcessor) -> String {
    match core.dispatch_command(Command::EnsureLikedSongsPlaylist).await.unwrap() {
        CommandResponse::EntityId(id) => id,
        other => panic!("unexpected {other:?}"),
    }
}

async fn in_liked(pool: &SqlitePool, liked: &str, id: &str) -> bool {
    sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM playlist_tracks WHERE playlist_id=? AND track_id=?)")
        .bind(liked).bind(id).fetch_one(pool).await.unwrap()
}

async fn manual_like(pool: &SqlitePool, id: &str) -> i64 {
    sqlx::query_scalar("SELECT COALESCE(MAX(manual_like),0) FROM track_statistics WHERE user_id='default' AND track_id=?")
        .bind(id).fetch_one(pool).await.unwrap()
}

async fn tombstoned(pool: &SqlitePool, liked: &str, id: &str) -> bool {
    sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM sync_tombstones WHERE entity_type='playlist_song' AND entity_id=?)")
        .bind(format!("{liked}:{id}")).fetch_one(pool).await.unwrap()
}

#[tokio::test]
async fn online_like_then_unlike_clears_rating_playlist_and_reaches_the_cloud() {
    let pool = create_in_memory_pool().await.unwrap();
    let temp = tempfile::tempdir().unwrap();
    let core = core(&pool, &temp).await;
    let liked = liked_id(&core).await;
    let id = "jiosaavn:abc";

    // The PC's like: ensure the row with its metadata, then rate it.
    core.dispatch_command(Command::AddTrackToPlaylist {
        playlist_id: liked.clone(),
        track_id: id.into(),
        title: Some("Song".into()),
        artist: Some("Artist".into()),
        album: None,
        duration_secs: Some(180.0),
        cover_art_url: None,
        preview_url: None,
    })
    .await
    .unwrap();
    core.dispatch_command(Command::LikeTrack { track_id: id.into() }).await.unwrap();
    assert!(in_liked(&pool, &liked, id).await);
    assert_eq!(manual_like(&pool, id).await, 1);
    assert!(!tombstoned(&pool, &liked, id).await, "a like leaves no tombstone");

    core.dispatch_command(Command::RemoveTrackFeedback { track_id: id.into() }).await.unwrap();
    assert!(!in_liked(&pool, &liked, id).await, "unlike leaves Liked Songs");
    assert_eq!(manual_like(&pool, id).await, 0, "and clears the rating the heart reads");
    assert!(tombstoned(&pool, &liked, id).await, "so the next pull can't bring it back");

    core.dispatch_command(Command::LikeTrack { track_id: id.into() }).await.unwrap();
    assert!(in_liked(&pool, &liked, id).await);
    assert!(!tombstoned(&pool, &liked, id).await, "a re-like drops the old tombstone");
}

#[tokio::test]
async fn unliking_one_saved_id_clears_a_like_stored_under_another() {
    let pool = create_in_memory_pool().await.unwrap();
    let temp = tempfile::tempdir().unwrap();
    online_song(&pool, "jiosaavn:actual").await;
    online_song(&pool, "itunes:saved").await;
    let core = core(&pool, &temp).await;
    let liked = liked_id(&core).await;

    core.dispatch_command(Command::LikeTrack { track_id: "itunes:saved".into() }).await.unwrap();
    assert!(in_liked(&pool, &liked, "itunes:saved").await);

    core.dispatch_command(Command::RemoveTrackFeedback { track_id: "jiosaavn:actual".into() }).await.unwrap();
    assert!(!in_liked(&pool, &liked, "itunes:saved").await, "the same recording is unliked everywhere");
    assert_eq!(manual_like(&pool, "itunes:saved").await, 0);
    assert!(tombstoned(&pool, &liked, "itunes:saved").await);
}

fn set_liked(id: &str, liked: bool) -> Command {
    Command::SetSongLiked {
        track_id: id.into(),
        liked,
        title: Some("Fresh Song".into()),
        artist: Some("Fresh Artist".into()),
        album: None,
        duration_secs: Some(200.0),
        cover_art_url: None,
        preview_url: None,
    }
}

#[tokio::test]
async fn set_song_liked_saves_an_unsaved_online_song_and_is_idempotent() {
    let pool = create_in_memory_pool().await.unwrap();
    let temp = tempfile::tempdir().unwrap();
    let core = core(&pool, &temp).await;
    let liked = liked_id(&core).await;
    let id = "jiosaavn:new";

    core.dispatch_command(set_liked(id, true)).await.unwrap();
    core.dispatch_command(set_liked(id, true)).await.expect("liking twice is harmless");
    assert!(in_liked(&pool, &liked, id).await);
    assert_eq!(manual_like(&pool, id).await, 1);
    let rows: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM playlist_tracks WHERE playlist_id=? AND track_id=?")
        .bind(&liked).bind(id).fetch_one(&pool).await.unwrap();
    assert_eq!(rows, 1, "one Liked Songs entry, however many likes");
    let title: String = sqlx::query_scalar("SELECT title FROM tracks WHERE id=?").bind(id).fetch_one(&pool).await.unwrap();
    assert_eq!(title, "Fresh Song", "saved with the details sent along");

    core.dispatch_command(set_liked(id, false)).await.unwrap();
    core.dispatch_command(set_liked(id, false)).await.expect("unliking twice is harmless");
    assert!(!in_liked(&pool, &liked, id).await);
    assert_eq!(manual_like(&pool, id).await, 0);
    assert!(tombstoned(&pool, &liked, id).await);
}

#[tokio::test]
async fn set_song_liked_refuses_a_song_from_the_users_own_folders() {
    let pool = create_in_memory_pool().await.unwrap();
    let temp = tempfile::tempdir().unwrap();
    online_song(&pool, "mine").await;
    sqlx::query("UPDATE tracks SET format='flac', file_path='/home/me/Music/mine.flac' WHERE id='mine'")
        .execute(&pool).await.unwrap();
    let core = core(&pool, &temp).await;
    let refused = core.dispatch_command(set_liked("mine", true)).await;
    assert!(format!("{refused:?}").contains("own folders"), "{refused:?}");
}

/// The bug behind "Like Failed": a like's transaction read, then wrote, and failed at
/// once ("database is locked") when anything else wrote in between. Now every like
/// waits its turn, even with a steady stream of other writes.
#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn likes_succeed_while_the_app_keeps_writing() {
    let temp = tempfile::tempdir().unwrap();
    let pool = init_db_pool(temp.path().join("kaze.db")).await.unwrap();
    online_song(&pool, "jiosaavn:busy").await;
    let core = core(&pool, &temp).await;
    let liked = liked_id(&core).await;

    let stop = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
    let writer = {
        let (pool, stop) = (pool.clone(), stop.clone());
        tokio::spawn(async move {
            let mut n = 0u64;
            while !stop.load(std::sync::atomic::Ordering::Relaxed) {
                n += 1;
                sqlx::query("INSERT INTO playback_history(id,track_id,started_at,ended_at,seconds_listened,percentage_listened,completed,skipped,source) VALUES(?, 'jiosaavn:busy', 0, 0, 1, 0.1, 0, 0, 'test')")
                    .bind(format!("listen-{n}")).execute(&pool).await.unwrap();
            }
        })
    };
    for round in 0..20 {
        let liked_now = round % 2 == 0;
        core.dispatch_command(set_liked("jiosaavn:busy", liked_now))
            .await
            .unwrap_or_else(|e| panic!("like {round} failed under concurrent writes: {e:?}"));
    }
    stop.store(true, std::sync::atomic::Ordering::Relaxed);
    writer.await.unwrap();
    assert!(!in_liked(&pool, &liked, "jiosaavn:busy").await, "ends on the last call (unlike)");
    assert_eq!(manual_like(&pool, "jiosaavn:busy").await, 0);
}
