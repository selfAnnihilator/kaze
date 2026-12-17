import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// The experimental Sakuga UI (src/sakuga/): its own entry and shell over the shared
// state hook. Server rendering runs no effects, so no IPC or Tauri window is touched.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".")) {
      const base = new URL(specifier, context.parentURL);
      for (const suffix of [".ts", ".tsx", "/index.ts", "/index.tsx"]) if (existsSync(new URL(base.href + suffix))) return next(base.href + suffix, context);
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith(".css")) return { format: "module", source: "export default {};", shortCircuit: true };
    if (url.endsWith(".tsx") || url.endsWith(".ts")) return { format: "module", source: ts.transpileModule(readFileSync(new URL(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText, shortCircuit: true };
    return next(url, context);
  },
});

const store = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), clear: () => store.clear() } });

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sakugaFiles = (dir = "src/sakuga") => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? sakugaFiles(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []);

const settings = {
  database_path: "/tmp/kaze.db",
  cache_dir: "/tmp/kaze-cache",
  audio: { default_volume: 0.8 },
  history: { min_meaningful_seconds: 30, min_meaningful_percentage: 0.5 },
  metadata: { provider_priority: [] },
  downloads: { auto_import: true, max_concurrent_downloads: 2 },
};

test("the Sakuga shell renders its top tabs, Home stage and right column", async () => {
  const { SakugaApp } = await import("../src/sakuga/SakugaApp.tsx");
  const markup = renderToStaticMarkup(React.createElement(SakugaApp, { initialSettings: settings }));
  assert.match(markup, /class="sk-app"/);
  for (const tab of ["Home", "Library", "Discover", "Playlists"]) assert.match(markup, new RegExp(`class="sk-tab"[^>]*>${tab}<`));
  assert.match(markup, /class="sk-home"/, "Home opens on the Now Playing stage");
  assert.match(markup, /aria-label="Up Next"/);
  assert.match(markup, /aria-label="Familiarity"/, "the Flow dial is a real range input");
  assert.match(markup, /aria-label="Seek"/);
});

test("top tabs follow the route and the open collection", async () => {
  const { tabForView } = await import("../src/sakuga/TopBar.tsx");
  assert.equal(tabForView("now_playing"), "home");
  assert.equal(tabForView("albums"), "library");
  assert.equal(tabForView("downloads"), "library");
  assert.equal(tabForView("library", "playlist"), "playlists");
  assert.equal(tabForView("library", "chart"), "discovery");
  assert.equal(tabForView("settings"), null);
});

test("the effects switch is remembered and an absent core draws nothing", async () => {
  const pref = await import("../src/sakuga/effectsPreference.ts");
  pref.setEffectsEnabled(false);
  assert.equal(store.get("kaze.sakuga.effects"), "off");
  assert.equal(pref.effectsEnabled(), false);
  pref.setEffectsEnabled(true);
  globalThis.window = globalThis.window || {};
  const { react } = await import("../src/sakuga/fx.ts");
  assert.doesNotThrow(() => react("play", {}), "no core loaded: a no-op, never an error");
});

const SHARED_HOOKS = /presentation\/mobile\/(lyrics\/useLyrics|profile\/useProfileStats|settings\/(useMusicTaste|useTasteArtistPicks|artistChoices))"/g;

test("this build opens only Sakuga", () => {
  assert.match(read("index.html"), /src="\/src\/sakuga\/main\.tsx"/);
  for (const f of sakugaFiles()) {
    // Data hooks the phone and PC already share are fine; the phone's screens are not.
    const source = read(f).replace(SHARED_HOOKS, "");
    assert.doesNotMatch(source, /presentation\/(Brutalist|Spatial)|presentation\/mobile|from "\.\.\/App"/, f);
    assert.doesNotMatch(read(f), /new Audio\(|<audio/, `${f}: playback stays in the Rust backend`);
  }
  assert.match(read("public/sakuga-vfx/LICENSE"), /MIT License/, "the vendored core keeps its license");
});

test("Sakuga keeps playback ticks out of the shell", () => {
  assert.doesNotMatch(read("src/sakuga/SakugaApp.tsx"), /usePlaybackProgress/);
  assert.match(read("src/sakuga/player/SeekBar.tsx"), /usePlaybackProgress\(\)/, "only the seek leaf subscribes");
  for (const f of sakugaFiles()) assert.doesNotMatch(read(f), /backdrop-filter/, f);
  for (const f of ["layout", "controls", "screens", "base"]) assert.doesNotMatch(read(`src/sakuga/styles/${f}.css`), /backdrop-filter|filter:\s*blur/, f);
});

test("Sakuga pages: notifications time, listening time, smart mixes and tabs", async () => {
  const { ago } = await import("../src/sakuga/chrome/NotificationsPopover.tsx");
  const now = Date.parse("2026-12-16T12:00:00Z");
  assert.equal(ago(now - 30_000, now), "now");
  assert.equal(ago(now - 5 * 60_000, now), "5m");
  assert.equal(ago((now - 3 * 3600_000) / 1000, now), "3h", "seconds are read as seconds");

  const { listenTime } = await import("../src/sakuga/screens/ProfileScreen.tsx");
  assert.equal(listenTime(4320), "1h 12m");
  assert.equal(listenTime(48 * 60), "48m");
  assert.equal(listenTime(212 * 3600), "212h");

  const { smartMixes } = await import("../src/sakuga/screens/discoverCollections.tsx");
  const mixes = smartMixes([
    { id: "1", name: "Evening Glide", is_smart_mix: 1 },
    { id: "2", name: "evening glide ", is_smart_mix: 1 },
    { id: "3", name: "Night Drive", is_smart_mix: 0 },
  ]);
  assert.deepEqual(mixes.map((m) => m.id), ["1"], "one mix per name, never your own playlists");

  const { tabForView } = await import("../src/sakuga/TopBar.tsx");
  assert.equal(tabForView("smart_mixes"), "discovery", "smart mixes live in Discover");
  assert.equal(tabForView("playlists", "mix"), "discovery");
  assert.equal(tabForView("library", "playlist"), "playlists");
  assert.equal(tabForView("stats"), null);
});

test("Sakuga: no queue page, notifications are a popup, Home scrolls over a pinned stage", () => {
  const app = read("src/sakuga/SakugaApp.tsx");
  assert.match(app, /"queue", "notifications", "wishlist"/, "old pages fall back to Home");
  assert.match(read("src/sakuga/TopBar.tsx"), /<NotificationsBell api=\{notifications\} \/>/);
  assert.match(read("src/sakuga/styles/home.css"), /\.sk-home-pin \{\s*position: sticky;/);
  for (const f of sakugaFiles()) assert.doesNotMatch(read(f), /wishlist/i.test(f) ? /$^/ : /Add to wishlist|handleAddToWishlist/, `${f}: no wishlist`);
});

test("Sakuga search: library matches, artists from the results, owned count", async () => {
  const { searchExtras, splitArtists } = await import("../src/sakuga/screens/searchModel.ts");
  assert.deepEqual(splitArtists("Shae Gill, Ali Sethi & Coke Studio feat. Diljit"), ["Shae Gill", "Ali Sethi", "Coke Studio", "Diljit"]);
  const results = [
    { title: "Pasoori", artist: "Shae Gill, Ali Sethi", local_copy: true },
    { title: "Pasoori (Reprise)", artist: "Ali Sethi" },
    { title: "Pasoori", artist: "JalRaj", matched_local_track_id: "t9" },
  ];
  const tracks = [
    { id: "t1", title: "Pasoori", artist_name: "Ali Sethi", album_title: "Coke Studio 14" },
    { id: "t2", title: "Other", artist_name: "Someone" },
    { id: "t3", title: "Pasoori", pending: true },
    { id: "t9", title: "Pasoori (Live)", artist_name: "JalRaj" },
  ];
  const albums = [{ id: "a1", title: "Pasoori Remixes", artist_name: "Various" }, { id: "a2", title: "Elsewhere" }];
  const x = searchExtras("  pasoori ", results, tracks, albums);
  assert.deepEqual(x.libraryTracks.map((t) => t.id), ["t1", "t9"], "matches title/artist/album, skips placeholders");
  assert.deepEqual(searchExtras("jalraj remix", results, tracks, albums).libraryTracks.map((t) => t.id), ["t9"], "songs the search marked as owned always show");
  assert.deepEqual(x.libraryAlbums.map((a) => a.id), ["a1"]);
  assert.deepEqual(x.artists, ["Ali Sethi", "Shae Gill", "JalRaj"], "most frequent first, then first seen");
  assert.equal(x.ownedCount, 2);
  assert.deepEqual(searchExtras("", results, tracks, albums).libraryTracks.map((t) => t.id), ["t9"], "an empty query matches only owned songs");
  assert.match(read("src/sakuga/screens/DiscoverScreen.tsx"), /<SearchScreen c=\{c\} query=\{searching\} \/>/);
});
