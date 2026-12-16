//! Liking a song the way music apps do: one idempotent "liked = true/false" call
//! per song (`SetSongLiked`). The song's rating and its Liked Songs entry are
//! saved in one transaction (see `set_song_feedback`), so they never disagree and
//! nothing has to be undone by the caller. Repeating a call changes nothing.

use super::*;

/// A song's details, sent along so an online song can be saved before it's liked.
#[derive(Default)]
pub(super) struct SongDetails {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub duration_secs: Option<f64>,
    pub cover_art_url: Option<String>,
    pub preview_url: Option<String>,
}

type ExternalRow = (String, String, Option<String>, Option<f64>, Option<String>, Option<String>);

/// A usable title: not empty and not a raw provider id.
fn is_clean_title(title: &Option<String>) -> bool {
    title.as_deref().is_some_and(|t| !t.trim().is_empty() && !t.starts_with("itunes:") && !t.starts_with("online:"))
}

impl CoreProcessor {
    /// Saves an online song's record (or refreshes a placeholder one). Prefers the
    /// details sent along, then the catalog's (`external_tracks`), then the id.
    pub(super) async fn ensure_online_song(&self, track_id: &str, details: SongDetails) -> AppResult<()> {
        let existing = self.library_service.track_repo().find_by_id(track_id).await?;
        let placeholder = existing.as_ref().is_none_or(|t| {
            t.title.starts_with("itunes:") || t.title.starts_with("online:") || t.format == "online"
        });
        if !placeholder {
            return Ok(());
        }
        let d = if is_clean_title(&details.title) {
            details
        } else {
            let row: Option<ExternalRow> = sqlx::query_as(
                "SELECT title, artist, album, duration_secs, cover_art_url, preview_url FROM external_tracks WHERE id = ?",
            )
            .bind(track_id)
            .fetch_optional(&self.db_pool)
            .await
            .ok()
            .flatten();
            match row {
                Some((title, artist, album, duration_secs, cover_art_url, preview_url)) => SongDetails {
                    title: Some(title), artist: Some(artist), album, duration_secs, cover_art_url, preview_url,
                },
                None => details,
            }
        };
        let title = d.title.filter(|t| !t.is_empty()).unwrap_or_else(|| track_id.to_string());
        crate::recommendations::mixes::ensure_online_track(
            &self.db_pool,
            &OnlineTrackInput {
                id: track_id,
                title: &title,
                artist: d.artist.as_deref(),
                album: d.album.as_deref(),
                duration_secs: d.duration_secs,
                cover_art_url: d.cover_art_url.as_deref(),
                preview_url: d.preview_url.as_deref(),
            },
        )
        .await
    }

    /// Likes or unlikes a song in one step. Online songs that aren't saved yet are
    /// saved first from their details. Only songs from the user's own folders are
    /// refused (by `set_song_feedback`).
    pub(super) async fn set_song_liked(&self, track_id: &str, liked: bool, details: SongDetails) -> AppResult<()> {
        if is_clean_title(&details.title) {
            self.ensure_online_song(track_id, details).await?;
        }
        self.set_song_feedback(track_id, i64::from(liked)).await
    }
}
