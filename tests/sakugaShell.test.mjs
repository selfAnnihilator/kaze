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

test("Sakuga is the 3rd and 4th interface of the main app and imports no other shell", () => {
  assert.match(read("index.html"), /src="\/src\/main\.tsx"/, "one entry for every interface");
  assert.match(read("src/main.tsx"), /isSakugaStyle\(settings\.interface_style\)[\s\S]*import\("\.\/sakuga\/openSakuga"\)/, "Sakuga loads only when chosen");
  assert.match(read("index.html"), /Noto\+Sans\+JP/, "the katakana font is available to every interface");
  for (const f of sakugaFiles()) {
    // Data hooks the phone and PC already share are fine; the phone's screens are not.
    const source = read(f).replace(SHARED_HOOKS, "");
    assert.doesNotMatch(source, /presentation\/(Brutalist|Spatial)|from "\.\.\/App"/, f);
    // The phone layout may use the phone's bridge, settings data and shared overlays, never its screens.
    if (f.includes("sakuga/phone/")) assert.doesNotMatch(source, /presentation\/mobile\/Mobile(App|Home|Discover|Library|Deck|Settings|Profile|Lyrics|Queue|PageView)"/, f);
    else assert.doesNotMatch(source, /presentation\/mobile/, f);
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

test("Sakuga: the katakana pulse only while playing and visible, compositor-only", async () => {
  const css = read("src/sakuga/styles/layout.css");
  assert.match(css, /\.sk-beat-host\.is-playing \.sk-sfx--hero/, "pulse is gated on playing");
  assert.match(css, /:root\[data-hidden\] \.sk-beat-host \.sk-sfx \{\s*animation-play-state: paused;/, "paused when the window is hidden");
  assert.match(css, /:root\[data-fx="off"\] \.sk-beat-host \.sk-sfx \{\s*animation: none;/, "Impact effects off stops it");
  for (const frames of css.match(/@keyframes sk-pulse-[a-z]+ \{[^@]*?\n\}/g) || []) assert.doesNotMatch(frames, /(width|height|top|left|margin|padding|font-size):/, "only transform animates");
  assert.match(read("src/sakuga/screens/HomeStage.tsx"), /sk-beat-host\$\{state\.is_playing \? " is-playing" : ""\}/);
  assert.match(read("src/sakuga/player/FullscreenPlayer.tsx"), /sk-fullscreen-cover sk-beat-host[\s\S]*<BeatSfx /, "full screen pulses on the beat too");

  const { trackPageVisibility } = await import("../src/sakuga/pageVisibility.ts");
  const handlers = [];
  const doc = { hidden: true, documentElement: { dataset: {} }, addEventListener: (_e, h) => handlers.push(h), removeEventListener: () => handlers.pop() };
  const stop = trackPageVisibility(doc);
  assert.equal(doc.documentElement.dataset.hidden, "", "hidden at start is marked");
  doc.hidden = false; handlers[0]();
  assert.equal("hidden" in doc.documentElement.dataset, false, "visible again clears the mark");
  stop();
  assert.equal(handlers.length, 0);
});

test("Sakuga Dark: a role-based night palette chosen in Interface style, applied before first paint", async () => {
  const tokens = read("src/styles/tokens.css");
  const dark = tokens.slice(tokens.indexOf(':root[data-ui="sakuga"][data-theme="dark"]'));
  for (const role of ["--sk-paper", "--sk-card", "--sk-wash", "--sk-ink", "--sk-line", "--sk-solid", "--sk-on-solid", "--sk-shadow", "--sk-on-pri"]) assert.match(dark, new RegExp(`${role}:`), `dark sets ${role}`);
  assert.match(dark, /--sk-line: #0b0a16;/, "line art stays dark ink at night, not inverted");
  const css = ["layout", "controls", "screens", "pages", "chrome", "dialogs", "home", "search", "settings", "base"].map((f) => read(`src/sakuga/styles/${f}.css`)).join("\n");
  assert.doesNotMatch(css, /(border[a-z-]*|outline|box-shadow|text-shadow|stroke):[^;]*var\(--sk-ink\)/, "outlines use --sk-line, never the text colour");
  assert.doesNotMatch(css, /background: var\(--sk-ink\);\s*color: var\(--sk-paper\)/, "ink fills use --sk-solid");
  assert.match(read("src/sakuga/openSakuga.tsx"), /setSakugaTheme\(settings\.interface_style === "sakuga-dark"[\s\S]*render\(<StartupLoader/, "the saved theme is on <html> before anything renders");
  assert.match(read("src/presentation/interfaceShell.ts"), /\{ style: "sakuga-dark", label: "Sakuga Dark" \}/);
  assert.match(read("src/sakuga/screens/SettingsScreen.tsx"), /<InterfaceStyle \/>/);

  globalThis.document = { documentElement: { dataset: {} } };
  const { setSakugaTheme, sakugaTheme } = await import("../src/sakuga/themePreference.ts");
  setSakugaTheme("dark");
  assert.equal(document.documentElement.dataset.theme, "dark");
  setSakugaTheme("light");
  assert.equal("theme" in document.documentElement.dataset, false);
  assert.equal(sakugaTheme(), "light");
  delete globalThis.document;
});

test("Sakuga: ドン! and ゴゴゴ alternate on the song's beat; the gear toggles Settings", async () => {
  const { beatSeconds, beatPhase, FALLBACK_BPM } = await import("../src/sakuga/player/BeatSfx.tsx");
  assert.equal(beatSeconds(120), 0.5);
  assert.equal(beatSeconds(174), 60 / 87, "fast songs pulse at half time");
  assert.equal(beatSeconds(60), 0.5, "slow songs pulse at double time");
  assert.equal(beatSeconds(null), 60 / FALLBACK_BPM, "online songs use a steady default beat");
  assert.equal(beatPhase(1.25, 0.5), 0.25, "position inside the two-beat cycle");
  assert.equal(beatPhase(0.75, 0.5), 0.75, "second half: ゴゴゴ's beat");
  const css = read("src/sakuga/styles/layout.css");
  assert.match(css, /\.sk-sfx--rumble \{\s*animation-name: sk-pulse-rumble;\s*animation-delay: calc\(var\(--sk-phase\) \+ var\(--sk-beat\)\);/, "ゴゴゴ hits one beat after ドン!");
  const beat = read("src/sakuga/player/BeatSfx.tsx");
  assert.match(beat, /query: "GetTrackTempo"/);
  assert.doesNotMatch(beat, /usePlaybackProgress|usePlaybackSelector/, "no per-tick renders: a raw listener only re-aligns after a seek");

  const app = read("src/sakuga/SakugaApp.tsx");
  assert.match(app, /if \(currentView !== "settings"\) return handleSelectView\("settings"\);\s*if \(!navigateBack\(\)\) handleSelectView\("home"\);/);
  assert.match(read("src/sakuga/TopBar.tsx"), /aria-pressed=\{at === "settings"\} onClick=\{onSettings\}/);
});

test("Sakuga loaders: startup charge-up, ink skeletons, play ticks; themed, compositor-only, pause when hidden", async () => {
  const { StartupLoader, Skeleton, PlayTicks } = await import("../src/sakuga/loaders.tsx");
  const startup = renderToStaticMarkup(React.createElement(StartupLoader));
  assert.match(startup, /role="status"/);
  assert.equal((startup.match(/sk-charge-line/g) || []).length, 10, "speed lines");
  assert.match(startup, /風/); assert.match(startup, /ドン!/); assert.match(startup, /ゴゴゴ/);
  const rows = renderToStaticMarkup(React.createElement(Skeleton, { rows: 4, label: "Loading songs" }));
  assert.equal((rows.match(/sk-skeleton-item/g) || []).length, 4);
  assert.match(rows, /aria-label="Loading songs"/);
  assert.equal((renderToStaticMarkup(React.createElement(PlayTicks)).match(/class="sk-tick"/g) || []).length, 8);

  const css = read("src/sakuga/styles/loaders.css");
  for (const frames of css.match(/@keyframes [a-z-]+ \{[\s\S]*?\n\}/g) || []) {
    assert.doesNotMatch(frames.replace(/@keyframes [a-z-]+/, ""), /(width|height|top|left|right|bottom|margin|padding|background|color|border)[a-z-]*:/, `${frames.split(" ")[1]} animates only transform/opacity`);
  }
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, "colours come from --sk-* tokens, so dark follows");
  assert.match(css, /:root\[data-hidden\] \.sk-startup \*/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(read("src/sakuga/openSakuga.tsx"), /render\(<StartupLoader \/>\);/);
  assert.match(read("src/sakuga/player/Transport.tsx"), /\{p\.isLoading && <PlayTicks \/>\}/);
  for (const f of ["screens/RecList.tsx", "TrackList.tsx", "home/HomeFeed.tsx", "screens/discoverCollections.tsx", "screens/ProfileScreen.tsx", "screens/SearchScreen.tsx"]) {
    assert.match(read(`src/sakuga/${f}`), /<Skeleton /, `${f} shows the skeleton while loading`);
  }
});

test("Sakuga full screen: the app underneath stops painting so effects keep the frame budget", () => {
  assert.match(read("src/sakuga/SakugaApp.tsx"), /sk-app\$\{k\.isFullscreen \? " is-fullscreen" : ""\}/);
  const css = read("src/sakuga/styles/pages.css");
  assert.match(css, /\.sk-app\.is-fullscreen > :is\(\.sk-topbar, \.sk-home-scroll, \.sk-body\) \{\s*visibility: hidden;\s*content-visibility: hidden;/);
  assert.match(css, /\.sk-fullscreen \{\s*isolation: isolate;\s*contain: layout paint;/);
});

test("Sakuga startup loader plays at least one full charge-up cycle", () => {
  const main = read("src/sakuga/openSakuga.tsx");
  assert.match(main, /STARTUP_MIN_MS = 1000/);
  assert.match(main, /Promise\.all\(\[import\("\.\/SakugaApp"\), startupMinimum\(\)\]\)/, "waits alongside loading, not after it");
  assert.match(main, /prefers-reduced-motion: reduce/, "no wait when motion is reduced");
  assert.match(read("src/sakuga/styles/loaders.css"), /--sk-charge-cycle: var\(--duration-long\)/);
  assert.match(read("src/styles/tokens.css"), /--duration-long: calc\(1000 \* var\(--duration-unit\)\)/, "cycle matches the minimum");
});

test("mouse-clicked Sakuga buttons lose the focus ring and leave Space and Enter alone", () => {
  assert.match(read("src/sakuga/SakugaApp.tsx"), /^  usePointerFocus\(\);$/m);
  assert.match(read("src/presentation/usePointerFocus.ts"), /closest\("\.kaze-interface, \.sk-app"\)/);
  assert.match(read("src/sakuga/styles/base.css"), /\.sk-app \[data-pointer-focus\]:focus-visible \{\s*outline: none;/);
  assert.match(read("src/hooks/app/useWindowShortcuts.ts"), /:not\(\.fullscreen-player, \.sk-fullscreen\)/, "the full-screen player keeps Space and F");
});
