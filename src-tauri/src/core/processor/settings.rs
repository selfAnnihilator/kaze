//! Processor handlers for app settings.

use super::routing::misrouted;
use super::*;

/// Every saved Interface Style. Sakuga and Sakuga Dark open the separate Sakuga shell.
const INTERFACE_STYLES: [&str; 4] = ["spatial", "brutalist", "sakuga", "sakuga-dark"];

impl CoreProcessor {
    pub(super) async fn settings_command(&self, cmd: Command) -> AppResult<CommandResponse> {
        match cmd {
            Command::SetCloseButtonBehavior { behavior } => {
                self.set_close_button_behavior(behavior).await?;
                Ok(CommandResponse::Ok)
            }
            Command::SetInterfaceStyle { style } => {
                if !INTERFACE_STYLES.contains(&style.as_str()) {
                    return Err(AppError::Validation("Unknown interface style".to_string()));
                }
                self.settings_repo
                    .set_setting("interface_style", &style)
                    .await?;
                Ok(CommandResponse::Ok)
            }
            other => Err(misrouted(&other)),
        }
    }

    pub(super) async fn settings_query(&self, query: Query) -> AppResult<QueryResponse> {
        match query {
            Query::GetSettings => {
                self.initialize_close_behavior().await?;
                let mut cfg = self.config.read().await.clone();
                cfg.close_button_behavior = self.close_button_behavior().to_string();
                let mut val =
                    serde_json::to_value(&cfg).map_err(|e| AppError::Internal(e.to_string()))?;
                let style = self.settings_repo.get_setting("interface_style").await?;
                // Unknown or missing values open the default interface.
                val["interface_style"] = serde_json::json!(style
                    .as_deref()
                    .filter(|saved| INTERFACE_STYLES.contains(saved))
                    .unwrap_or("spatial"));
                for (key, default) in [
                    ("enable_jiosaavn", true),
                    ("auto_fill_metadata", true),
                    ("enable_lastfm_similarity", true),
                ] {
                    val["metadata"][key] =
                        serde_json::json!(self.gap_enrichment.enabled(key, default).await);
                }
                // Canonical, so it matches the stored track paths exactly.
                let dir = self.download_service.download_dir();
                val["downloads"]["resolved_dir"] = serde_json::json!(dir
                    .canonicalize()
                    .unwrap_or_else(|_| dir.to_path_buf())
                    .to_string_lossy());
                Ok(QueryResponse::Settings(val))
            }
            other => Err(misrouted(&other)),
        }
    }
}
