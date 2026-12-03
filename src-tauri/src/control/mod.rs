//! Local control socket for Cef, the desktop voice assistant (Cargo feature
//! `cef-control`, local builds only: release builds never compile this).
//!
//! `$XDG_RUNTIME_DIR/kaze/control.sock` (folder 0700, socket 0600, same-uid
//! peers only) speaks JSON lines. Each request carries an `id` that its reply
//! echoes; requests on one connection run concurrently.
//!
//! - `{"id":1,"command":{"command":"Pause"}}` / `{"id":2,"query":{"query":"GetPlaybackState"}}`:
//!   the same JSON the UI sends to `execute_command` / `execute_query`, handled
//!   by the same `CoreProcessor`, so queue, history, stats and the window all
//!   update exactly as when the user clicks.
//! - `{"id":3,"subscribe":true}`: from then on `{"event":…}` lines carry every
//!   backend event (the UI's `backend-event` stream).
//! - `{"id":4,"ui":"show"|"hide"|"search","text":"…"}`: the window; `search`
//!   opens Kaze's search view with the text (`cef-ui` event, see `useCefControl`).
//!   (`text`, not `query`: a `query` key always means a data query.)
//!
//! Replies: `{"id":…,"ok":true,"result":…}` or `{"id":…,"ok":false,"error":"…"}`.
use crate::core::command::Command;
use crate::core::processor::CoreProcessor;
use crate::core::query::Query;
use serde_json::{json, Value};
use std::os::unix::fs::{MetadataExt, PermissionsExt};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{UnixListener, UnixStream};
use tokio::sync::mpsc;

#[cfg(test)]
mod tests;

/// Where the socket lives; None without a runtime dir (no session to serve).
pub fn socket_path() -> Option<PathBuf> {
    std::env::var_os("XDG_RUNTIME_DIR").map(|dir| PathBuf::from(dir).join("kaze").join("control.sock"))
}

/// Starts serving in the background. Failing to bind only logs: Kaze runs on.
pub fn start(processor: Arc<CoreProcessor>, handle: tauri::AppHandle) {
    let Some(path) = socket_path() else {
        tracing::warn!("cef-control: no XDG_RUNTIME_DIR, control socket off");
        return;
    };
    tauri::async_runtime::spawn(async move {
        match bind(&path) {
            Ok(listener) => {
                tracing::info!(path = %path.display(), "cef-control: listening");
                serve(listener, processor, Some(handle)).await;
            }
            Err(e) => tracing::warn!(?e, "cef-control: could not open the control socket"),
        }
    });
}

/// Binds the socket with private permissions, replacing a stale one left by a
/// crash; refuses if another Kaze is already answering on it.
pub fn bind(path: &Path) -> std::io::Result<UnixListener> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
        std::fs::set_permissions(dir, std::fs::Permissions::from_mode(0o700))?;
    }
    if path.exists() {
        if std::os::unix::net::UnixStream::connect(path).is_ok() {
            return Err(std::io::Error::new(std::io::ErrorKind::AddrInUse, "another Kaze owns the socket"));
        }
        std::fs::remove_file(path)?;
    }
    let listener = UnixListener::bind(path)?;
    std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600))?;
    Ok(listener)
}

fn own_uid() -> Option<u32> {
    std::fs::metadata("/proc/self").ok().map(|m| m.uid())
}

/// Accepts connections until the listener fails; only the same user is served.
pub async fn serve(listener: UnixListener, processor: Arc<CoreProcessor>, ui: Option<tauri::AppHandle>) {
    let uid = own_uid();
    loop {
        let Ok((stream, _)) = listener.accept().await else { break };
        let peer = stream.peer_cred().ok().map(|c| c.uid());
        if uid.is_none() || peer != uid {
            tracing::warn!(?peer, "cef-control: refused a connection from another user");
            continue;
        }
        tokio::spawn(connection(stream, processor.clone(), ui.clone()));
    }
}

async fn connection(stream: UnixStream, processor: Arc<CoreProcessor>, ui: Option<tauri::AppHandle>) {
    let (read, mut write) = stream.into_split();
    let (tx, mut rx) = mpsc::unbounded_channel::<Value>();
    let writer = tokio::spawn(async move {
        while let Some(msg) = rx.recv().await {
            let mut line = msg.to_string();
            line.push('\n');
            if write.write_all(line.as_bytes()).await.is_err() {
                break;
            }
        }
    });
    let mut lines = BufReader::new(read).lines();
    while let Ok(Some(line)) = lines.next_line().await {
        if line.trim().is_empty() {
            continue;
        }
        let (processor, ui, tx) = (processor.clone(), ui.clone(), tx.clone());
        tokio::spawn(async move {
            let request: Value = serde_json::from_str(&line).unwrap_or(Value::Null);
            let reply = handle(&request, &processor, ui.as_ref(), &tx).await;
            let _ = tx.send(reply);
        });
    }
    drop(tx);
    let _ = writer.await;
}

/// One request -> its reply.
pub async fn handle(
    request: &Value,
    processor: &Arc<CoreProcessor>,
    ui: Option<&tauri::AppHandle>,
    events: &mpsc::UnboundedSender<Value>,
) -> Value {
    let id = request.get("id").cloned().unwrap_or(Value::Null);
    let result = if let Some(command) = request.get("command") {
        run_command(command, processor).await
    } else if let Some(query) = request.get("query") {
        run_query(query, processor).await
    } else if request.get("subscribe").and_then(Value::as_bool) == Some(true) {
        subscribe(processor, events.clone());
        Ok(json!("subscribed"))
    } else if let Some(action) = request.get("ui").and_then(Value::as_str) {
        ui_action(ui, action, request.get("text").and_then(Value::as_str).unwrap_or(""))
    } else {
        Err("expected command, query, subscribe or ui".to_string())
    };
    match result {
        Ok(result) => json!({"id": id, "ok": true, "result": result}),
        Err(error) => json!({"id": id, "ok": false, "error": error}),
    }
}

/// A unit command may be sent without a payload; a struct one gets `{}` so
/// serde reports the missing fields instead of "invalid type: null".
fn with_payload(mut value: Value) -> Value {
    if let Some(obj) = value.as_object_mut() {
        let missing = obj.get("payload").is_none_or(Value::is_null);
        if missing && serde_json::from_value::<Command>(Value::Object(obj.clone())).is_err() {
            obj.insert("payload".to_string(), json!({}));
        }
    }
    value
}

async fn run_command(command: &Value, processor: &Arc<CoreProcessor>) -> Result<Value, String> {
    let parsed: Command =
        serde_json::from_value(with_payload(command.clone())).map_err(|e| format!("Command parse error: {e}"))?;
    let response = processor.dispatch_command(parsed).await.map_err(|e| e.to_string())?;
    serde_json::to_value(response).map_err(|e| e.to_string())
}

async fn run_query(query: &Value, processor: &Arc<CoreProcessor>) -> Result<Value, String> {
    let mut value = query.clone();
    if let Some(obj) = value.as_object_mut() {
        if obj.get("payload").is_none_or(Value::is_null)
            && serde_json::from_value::<Query>(Value::Object(obj.clone())).is_err()
        {
            obj.insert("payload".to_string(), json!({}));
        }
    }
    let parsed: Query = serde_json::from_value(value).map_err(|e| format!("Query parse error: {e}"))?;
    let response = processor.execute_query(parsed).await.map_err(|e| e.to_string())?;
    serde_json::to_value(response).map_err(|e| e.to_string())
}

/// Forwards backend events to this connection until it closes.
fn subscribe(processor: &Arc<CoreProcessor>, events: mpsc::UnboundedSender<Value>) {
    let mut rx = processor.event_bus().subscribe();
    tokio::spawn(async move {
        loop {
            match rx.recv().await {
                Ok(event) => {
                    let Ok(value) = serde_json::to_value(&event) else { continue };
                    if events.send(json!({"event": value})).is_err() {
                        break;
                    }
                }
                Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => continue,
                Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
            }
        }
    });
}

fn ui_action(ui: Option<&tauri::AppHandle>, action: &str, query: &str) -> Result<Value, String> {
    use tauri::{Emitter, Manager};
    let handle = ui.ok_or("no window")?;
    let window = handle.get_webview_window("main").ok_or("no main window")?;
    match action {
        "show" | "search" => {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
            if action == "search" {
                let query = query.trim();
                if query.is_empty() {
                    return Err("search needs a query".into());
                }
                handle.emit("cef-ui", json!({"action": "search", "query": query})).map_err(|e| e.to_string())?;
            }
        }
        "hide" => {
            let _ = window.hide();
        }
        other => return Err(format!("unknown ui action {other:?}")),
    }
    Ok(json!(action))
}
