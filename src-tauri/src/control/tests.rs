use super::*;
use crate::config::AppConfig;
use crate::database::create_in_memory_pool;
use crate::playback::backend::MockAudioBackend;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};

async fn processor() -> Arc<CoreProcessor> {
    let pool = create_in_memory_pool().await.unwrap();
    sqlx::query("INSERT INTO tracks (id, file_path, file_size, modified_timestamp, title, normalized_title, duration_secs, format, created_at, updated_at) VALUES ('one', '/test/one.wav', 1, 1, 'One', 'one', 180.0, 'wav', 1, 1)")
        .execute(&pool).await.unwrap();
    Arc::new(CoreProcessor::new_with_backend(
        pool,
        AppConfig::default_with_dirs(),
        Box::new(MockAudioBackend::new()),
    ))
}

struct Client {
    lines: tokio::io::Lines<BufReader<tokio::net::unix::OwnedReadHalf>>,
    write: tokio::net::unix::OwnedWriteHalf,
}

impl Client {
    async fn connect(path: &Path) -> Self {
        let (read, write) = UnixStream::connect(path).await.unwrap().into_split();
        Self { lines: BufReader::new(read).lines(), write }
    }

    async fn send(&mut self, request: Value) {
        self.write.write_all(format!("{request}\n").as_bytes()).await.unwrap();
    }

    async fn next(&mut self) -> Value {
        let line = tokio::time::timeout(Duration::from_secs(5), self.lines.next_line())
            .await.expect("reply in time").unwrap().expect("a line");
        serde_json::from_str(&line).unwrap()
    }

    /// The reply to `id`, skipping event lines.
    async fn reply(&mut self, id: i64) -> Value {
        loop {
            let msg = self.next().await;
            if msg.get("id") == Some(&json!(id)) {
                return msg;
            }
        }
    }
}

async fn served() -> (tempfile::TempDir, PathBuf, Arc<CoreProcessor>) {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("kaze").join("control.sock");
    let processor = processor().await;
    let listener = bind(&path).unwrap();
    tokio::spawn(serve(listener, processor.clone(), None));
    (dir, path, processor)
}

#[tokio::test]
async fn socket_is_private_and_a_stale_one_is_replaced() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("kaze").join("control.sock");
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, b"").unwrap(); // left by a crash: nobody answers
    let listener = bind(&path).unwrap();
    let mode = |p: &Path| std::fs::metadata(p).unwrap().permissions().mode() & 0o777;
    assert_eq!(mode(path.parent().unwrap()), 0o700);
    assert_eq!(mode(&path), 0o600);
    // A live owner is never taken over.
    let err = bind(&path).unwrap_err();
    assert_eq!(err.kind(), std::io::ErrorKind::AddrInUse);
    drop(listener);
}

#[tokio::test]
async fn commands_and_queries_reach_the_processor() {
    let (_dir, path, _processor) = served().await;
    let mut client = Client::connect(&path).await;
    client.send(json!({"id": 1, "command": {"command": "PlayTrack", "payload": {"track_id": "one", "source": null}}})).await;
    assert_eq!(client.reply(1).await["ok"], json!(true));
    client.send(json!({"id": 2, "query": {"query": "GetPlaybackState"}})).await;
    let state = client.reply(2).await;
    assert_eq!(state["ok"], json!(true), "{state}");
    assert_eq!(state["result"]["data"]["current_track_id"], json!("one"));
    client.send(json!({"id": 3, "command": {"command": "Pause"}})).await;
    assert_eq!(client.reply(3).await["ok"], json!(true));
}

#[tokio::test]
async fn bad_requests_get_an_error_not_a_hangup() {
    let (_dir, path, _processor) = served().await;
    let mut client = Client::connect(&path).await;
    client.send(json!({"id": 1, "command": {"command": "Explode"}})).await;
    let reply = client.reply(1).await;
    assert_eq!(reply["ok"], json!(false));
    assert!(reply["error"].as_str().unwrap().contains("Command parse error"));
    client.send(json!({"id": 2, "command": {"command": "PlayTrack"}})).await; // payload missing
    assert!(client.reply(2).await["error"].as_str().unwrap().contains("track_id"));
    client.send(json!({"id": 3, "ui": "search", "text": "x"})).await; // no window in tests
    let reply = client.reply(3).await;
    assert_eq!(reply["ok"], json!(false));
    assert_eq!(reply["error"], json!("no window"), "a ui request, not read as a query");
    client.write.write_all(b"not json\n").await.unwrap();
    assert_eq!(client.next().await["ok"], json!(false));
    client.send(json!({"id": 4, "query": {"query": "GetPlaylists"}})).await; // still served
    assert_eq!(client.reply(4).await["ok"], json!(true));
}

#[tokio::test]
async fn subscribers_get_backend_events() {
    let (_dir, path, _processor) = served().await;
    let mut client = Client::connect(&path).await;
    client.send(json!({"id": 1, "subscribe": true})).await;
    assert_eq!(client.reply(1).await["result"], json!("subscribed"));
    client.send(json!({"id": 2, "command": {"command": "SetVolume", "payload": {"volume": 0.4}}})).await;
    let mut saw_event = false;
    for _ in 0..20 {
        let msg = client.next().await;
        if msg.get("event").is_some() {
            saw_event = true;
            break;
        }
    }
    assert!(saw_event, "an event line after SetVolume");
}
