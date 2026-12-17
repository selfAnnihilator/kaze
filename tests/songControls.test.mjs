import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdtemp, writeFile, symlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
const directory = await mkdtemp(join(tmpdir(), "kaze-song-controls-"));
let controls;
try {
  const result = await build({ stdin: { contents: `export { DownloadButton, removeDownload } from './src/components/DownloadButton'; export { answerConfirm, confirmAction } from './src/services/confirmDialog'; export { downloadProgress, useSongDownloaded } from './src/services/downloadProgress'; export { isOnlineTrack } from './src/trackKind'; export { NotInterestedButton } from './src/components/NotInterestedButton'; export { recommendationPreferences } from './src/services/recommendationPreferences';`, resolveDir: process.cwd(), loader: "ts" }, bundle: true, format: "esm", write: false, packages: "external", jsx: "automatic" });
  await symlink(join(process.cwd(), "node_modules"), join(directory, "node_modules"));
  await writeFile(join(directory, "controls.mjs"), result.outputFiles[0].text);
  controls = await import(pathToFileURL(join(directory, "controls.mjs")));
} finally { await rm(directory, { recursive: true, force: true }); }
const song = { id: "transfer-one", provider: "jiosaavn", source_track_id: "recording-a", track_ids: ["saved-alias"], title: "Song", artist: "Artist", filename: "Artist - Song (recording-a).m4a", status: "DOWNLOADING", bytes_downloaded: 0, file_size: 100, created_at: 0 };
const button = (id, props = {}) => renderToStaticMarkup(React.createElement(controls.DownloadButton, { trackId: id, title: "Song", ...props }));
test("download fill follows the exact recording, survives saved aliases, and becomes a plain completed icon", () => {
  controls.downloadProgress.replace([song]);
  controls.downloadProgress.update(song.id, 41, 100);
  assert.match(button("saved-alias"), /scaleX\(0.41\)/);
  assert.match(button("saved-alias"), /41%/);
  assert.match(button("jiosaavn:recording-a"), /41%/);
  controls.downloadProgress.replace([{ ...song, bytes_downloaded: 0, file_size: 0 }]);
  assert.match(button("saved-alias"), /41%/, "a delayed task snapshot cannot rewind live progress");
  assert.doesNotMatch(button("jiosaavn:recording-b"), /41%|Downloaded Song/);
  controls.downloadProgress.replace([{ ...song, status: "COMPLETED", bytes_downloaded: 100 }]);
  assert.match(button("saved-alias"), /Downloaded Song/);
  assert.match(button("saved-alias"), /is-complete/);
  assert.doesNotMatch(button("saved-alias"), /song-download-fill|<span>Downloaded<\/span>/);
  assert.doesNotMatch(button("saved-alias"), /Downloading Song/);
  controls.downloadProgress.replace([song]);
  assert.match(button("saved-alias"), /Downloaded Song/, "a stale active snapshot cannot undo completion");
});
test("unknown size is honest 0% until bytes/total arrive, retries and unrelated songs stay independent", () => {
  controls.downloadProgress.replace([]);
  controls.downloadProgress.replace([{ ...song, file_size: 0 }]);
  assert.match(button("saved-alias"), /0%/);
  controls.downloadProgress.update(song.id, 100, 100);
  assert.match(button("saved-alias"), /99%/); // completion means the file has actually been committed
  controls.downloadProgress.replace([{ ...song, status: "FAILED" }]);
  assert.match(button("saved-alias"), /aria-label="Download Song"/);
  assert.doesNotMatch(button("saved-alias"), /disabled/);
});
test("not interested is a shared reversible pressed icon, including persisted hydration state", () => {
  const render = id => renderToStaticMarkup(React.createElement(controls.NotInterestedButton, { trackId: id, title: "Song" }));
  controls.recommendationPreferences.update(["song", "alias"], true);
  assert.match(render("song"), /aria-pressed="true"/);
  assert.match(render("alias"), /Allow Song in recommendations again/);
  controls.recommendationPreferences.update(["song", "alias"], false);
  assert.match(render("song"), /aria-pressed="false"/);
  assert.match(render("alias"), /aria-pressed="false"/);
  controls.recommendationPreferences.reset();
  assert.match(render("song"), /aria-pressed="false"/);
});
test("a completed download whose file is gone offers Download again", () => {
  controls.downloadProgress.replace([]);
  controls.downloadProgress.replace([{ ...song, status: "COMPLETED", bytes_downloaded: 100, file_present: false }]);
  assert.match(button("saved-alias"), /aria-label="Download Song"/);
  assert.doesNotMatch(button("saved-alias"), /disabled/);
  controls.downloadProgress.replace([{ ...song, status: "MISSING", bytes_downloaded: 100 }]);
  assert.match(button("saved-alias"), /aria-label="Download Song"/);
  controls.downloadProgress.replace([{ ...song, status: "COMPLETED", bytes_downloaded: 100, file_present: true }]);
  assert.match(button("saved-alias"), /Downloaded Song/);
});
test("a resolving track shows a neutral control, never a wrong Download or Downloaded", () => {
  controls.downloadProgress.replace([]);
  const html = button("local-uuid", { pending: true, downloaded: false });
  assert.match(html, /disabled/);
  assert.match(html, /aria-busy="true"/);
  assert.doesNotMatch(html, /Downloaded Song|aria-label="Download Song"|<span>Download<\/span>/);
  assert.match(button("local-uuid", { pending: true, downloaded: true }), /Checking download status/);
});
test("every view's downloaded flag follows the live task store", () => {
  const Probe = ({ id, source, local }) => React.createElement("i", null, String(controls.useSongDownloaded(id, source, local)));
  const read = (id, source, local) => renderToStaticMarkup(React.createElement(Probe, { id, source, local }));
  controls.downloadProgress.replace([]);
  assert.equal(read("jiosaavn:live-1", "live-1"), "<i>false</i>");
  assert.equal(read("local", undefined, true), "<i>true</i>", "local copies are downloaded");
  controls.downloadProgress.replace([{ ...song, id: "t-live", source_track_id: "live-1", track_ids: [], status: "COMPLETED", file_present: true }]);
  assert.equal(read("jiosaavn:live-1", "live-1"), "<i>true</i>");
  controls.downloadProgress.replace([{ ...song, id: "t-live", source_track_id: "live-1", track_ids: [], status: "MISSING" }]);
  assert.equal(read("jiosaavn:live-1", "live-1"), "<i>false</i>", "deleted files stop counting");
});
test("one rule decides local vs online, and pending tracks are unknown", () => {
  const local = { id: "d7ad19ab", file_path: "/home/u/Music/phonk/SLAY!.flac", format: "flac" };
  assert.equal(controls.isOnlineTrack(local), false);
  assert.equal(controls.isOnlineTrack({ ...local, file_path: "online://jiosaavn/x" }), true);
  assert.equal(controls.isOnlineTrack({ ...local, format: "online" }), true);
  assert.equal(controls.isOnlineTrack({ ...local, id: "online:abc" }), true);
  assert.equal(controls.isOnlineTrack({ ...local, file_path: "", format: "", pending: true }), undefined);
  assert.equal(controls.isOnlineTrack(undefined), undefined);
});
test("a pending now-playing song is always resolved, even when a newer playback event won the race", async () => {
  const { readFile } = await import("node:fs/promises");
  const app = await readFile(join(process.cwd(), "src/hooks/app/usePlaybackState.ts"), "utf8");
  const fetcher = app.slice(app.indexOf("const fetchPlaybackState = useCallback"), app.indexOf("}, []);", app.indexOf("const fetchPlaybackState = useCallback")));
  const staleBranch = fetcher.slice(fetcher.indexOf("if (revision !== playbackStateRevision.current)"));
  assert.ok(staleBranch.length < fetcher.length, "stale results get their own branch, not a bare return");
  assert.match(staleBranch.slice(0, 600), /setPlaybackState\(\(prev\) => resolvePending\(prev, resolved\)\)/);
  const resolver = app.slice(app.indexOf("function resolvePending"), app.indexOf("\n}\n", app.indexOf("function resolvePending")));
  assert.match(resolver, /prev\.current_track\?\.pending && prev\.current_track\.id === resolved\.id/);
});
test("a downloaded ✓ is clickable and offers removal", () => {
  controls.downloadProgress.replace([{ ...song, id: "t-done", source_track_id: "done-1", track_ids: ["local-row"], status: "COMPLETED", file_present: true }]);
  for (const html of [button("jiosaavn:done-1", { sourceId: "done-1" }), button("local-row")]) {
    assert.match(html, /Downloaded Song\. Click to remove/);
    assert.doesNotMatch(html, /disabled/, "the ✓ is a button you can press");
  }
  controls.downloadProgress.replace([]);
});
test("removing asks first: No changes nothing, Yes sends RemoveDownload", async () => {
  // Outside Tauri the API logs each call (browser mock): record them from there.
  const calls = [];
  const log = console.log;
  console.log = (label, request) => {
    if (String(label).startsWith("[Mock Browser API]")) calls.push(request?.command ?? request?.query);
    else log(label, request);
  };
  try {
    const kept = controls.removeDownload("jiosaavn:done-1", "done-1", "Song");
    controls.answerConfirm(false);
    assert.equal(await kept, false);
    assert.deepEqual(calls, [], "No sends nothing");
    const removed = controls.removeDownload("jiosaavn:done-1", "done-1", "Song");
    controls.answerConfirm(true);
    assert.equal(await removed, true);
    assert.deepEqual(calls, ["RemoveDownload", "GetDownloads"]);
    // A second question replaces an unanswered one, which counts as No.
    const first = controls.confirmAction({ title: "A", message: "a" });
    const second = controls.confirmAction({ title: "B", message: "b" });
    assert.equal(await first, false);
    controls.answerConfirm(true);
    assert.equal(await second, true);
  } finally { console.log = log; }
});
test("a playback answer from before the account was known is asked again, never dropped", async () => {
  const { playbackAnswerFate } = await import("../src/hooks/app/playbackAnswer.ts");
  assert.equal(playbackAnswerFate("default", "default", 3, 3), "apply");
  assert.equal(playbackAnswerFate("default", "user-1", 3, 3), "ask-again", "startup: the placeholder became the signed-in account");
  assert.equal(playbackAnswerFate("user-1", "user-1", 3, 4), "newer", "a newer query will answer");
  assert.equal(playbackAnswerFate("default", "user-1", 3, 4), "newer", "never two refetches for one change");
  const { readFile } = await import("node:fs/promises");
  const app = await readFile(join(process.cwd(), "src/hooks/app/usePlaybackState.ts"), "utf8");
  assert.match(app, /if \(fate === "ask-again"\) return void fetchPlaybackStateRef\.current\(\);/);
  assert.match(app, /fetchPlaybackStateRef\.current = fetchPlaybackState;/);
});
