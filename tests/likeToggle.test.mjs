import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createLikeSync, errorText, isLikePending, isRefusal, songLikedCommand, withLikedEntry, withManualLike, withRetry } from "../src/hooks/app/likeState.ts";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const SONG = { id: "jiosaavn:abc", title: "Song", artist: "Artist", duration_secs: 180 };

const REFUSED = "Validation error: Songs from your own folders can't be liked or disliked.";
const noWait = async () => {};

test("a click is one idempotent command with the song's details", () => {
  assert.deepEqual(songLikedCommand(SONG, true), {
    command: "SetSongLiked",
    payload: { track_id: "jiosaavn:abc", liked: true, title: "Song", artist: "Artist", album: undefined, duration_secs: 180, cover_art_url: undefined, preview_url: undefined },
  });
  assert.equal(songLikedCommand({ id: "x" }, false).payload.liked, false, "an unlike is the same command");
});

test("a brief failure is retried quietly, then succeeds", async () => {
  let calls = 0;
  const waits = [];
  const result = await withRetry(async () => { calls += 1; if (calls < 3) throw "database is locked"; return "ok"; }, [250, 750], async (ms) => { waits.push(ms); });
  assert.equal(result, "ok");
  assert.equal(calls, 3);
  assert.deepEqual(waits, [250, 750]);
});

test("a refusal isn't retried, and its text reaches the user", async () => {
  let calls = 0;
  await assert.rejects(withRetry(async () => { calls += 1; throw REFUSED; }, [250, 750], noWait), (error) => isRefusal(error));
  assert.equal(calls, 1);
  assert.equal(errorText(REFUSED), REFUSED, "Tauri rejects with a string: its text is kept");
  assert.equal(errorText(new Error("boom")), "boom");
});

test("a failure that lasts through the retries is reported once", async () => {
  let calls = 0;
  await assert.rejects(withRetry(async () => { calls += 1; throw "database is locked"; }, [250, 750], noWait));
  assert.equal(calls, 3);
});

/** A send whose replies wait until the test releases them. */
function heldBackend() {
  const sent = [];
  const waiting = [];
  const send = (liked) => new Promise((resolve, reject) => { sent.push(liked); waiting.push({ resolve, reject }); });
  const reply = (fail = false) => { const next = waiting.shift(); fail ? next.reject(new Error("refused")) : next.resolve(); };
  return { sent, send, reply };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("no click is ignored: three fast clicks end on the last one in at most two requests", async () => {
  const sync = createLikeSync();
  const api = heldBackend();
  const first = sync("a", true, api.send);
  assert.equal(isLikePending("a"), true);
  assert.deepEqual(await sync("a", false, api.send), { owner: false }, "a click during a save is kept, not dropped");
  assert.deepEqual(await sync("a", true, api.send), { owner: false });
  api.reply();
  await tick();
  assert.deepEqual(api.sent, [true], "the wanted state equals what was saved: nothing more to send");
  assert.deepEqual(await first, { owner: true, ok: true, liked: true });
  assert.equal(isLikePending("a"), false);
});

test("like then unlike while the like is saving ends unliked", async () => {
  const sync = createLikeSync();
  const api = heldBackend();
  const first = sync("b", true, api.send);
  await sync("b", false, api.send);
  api.reply();
  await tick();
  assert.deepEqual(api.sent, [true, false], "the unlike follows the like");
  api.reply();
  assert.deepEqual(await first, { owner: true, ok: true, liked: false });
});

test("a failed save reports the state to roll back from, and frees the song", async () => {
  const sync = createLikeSync();
  const api = heldBackend();
  const first = sync("c", true, api.send);
  api.reply(true);
  const outcome = await first;
  assert.equal(outcome.ok, false);
  assert.equal(outcome.failed, true, "the heart goes back to unliked");
  assert.equal(isLikePending("c"), false);
  const again = sync("c", true, api.send);
  api.reply();
  assert.equal((await again).ok, true, "the next click goes through");
});

test("optimistic state flips and rolls back cleanly", () => {
  const map = { x: ["mix"] };
  const liked = withLikedEntry(map, "x", "liked", true);
  assert.deepEqual(liked.x, ["mix", "liked"]);
  assert.equal(withLikedEntry(liked, "x", "liked", true), liked, "no change when already liked");
  assert.deepEqual(withLikedEntry(liked, "x", "liked", false).x, ["mix"]);
  const tracks = [{ id: "x", manual_like: 1 }, { id: "y", manual_like: 1 }];
  assert.deepEqual(withManualLike(tracks, "x", 0), [{ id: "x", manual_like: 0 }, { id: "y", manual_like: 1 }]);
  assert.equal(withManualLike(tracks, "online-only", 1), tracks, "an online song not in the library re-renders nothing");
  assert.equal(withManualLike(tracks, "x", 1), tracks, "no change, same array");
});

test("every player passes the heart's state to the online like", () => {
  assert.match(read("src/components/NowPlayingBar.tsx"), /liked: isLiked,/);
  assert.match(read("src/presentation/BrutalistDeck.tsx"), /liked: !!liked,/);
  assert.match(read("src/presentation/mobile/likeTrack.ts"), /liked: isPlayingLiked\(player\),/);
  const likes = read("src/hooks/app/useLikes.ts");
  assert.doesNotMatch(likes, /RemoveTrackFromPlaylist|AddTrackToPlaylist|"LikeTrack"|"RemoveTrackFeedback"/, "no multi-step chain to undo");
  assert.match(likes, /sync\(trackId, liked, \(next\) => saveLiked\(\{ id: trackId \}, next\)\)/, "library songs save the wanted state");
  assert.match(likes, /sync\(track\.id, liked, \(next\) => saveLiked\(track, next\)\)/, "online songs save the wanted state");
  assert.match(likes, /withRetry\(\(\) => dispatchCommand\(songLikedCommand/);
  assert.doesNotMatch(likes, /fetchHomeOverview/, "the feedback event refreshes home, not each click");
});

test("feedback replies don't flip the heart mid-burst, and refetches are debounced", () => {
  const events = read("src/hooks/app/backendEvents/accountEvents.ts");
  assert.match(events, /!isLikePending\(previous\.current_track\.id\)/);
  assert.match(events, /refreshAfterLikes\(\(\) => \{ void fetchDiscovery\(false, false\); void fetchPlaylists\(\); \}\)/);
});
