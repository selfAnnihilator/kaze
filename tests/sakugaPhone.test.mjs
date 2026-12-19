import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Sakuga on Android (src/sakuga/phone/). Server rendering runs no effects: no IPC, no history.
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
globalThis.window ??= globalThis;
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) } });
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const phoneFiles = (dir = "src/sakuga/phone") => readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? phoneFiles(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);

const route = (over = {}) => ({ currentView: "home", activeCollection: null, destination: {}, ...over });

test("phone pages: a typed search is one page; collections and albums are their own", async () => {
  const { pageIdentity } = await import("../src/sakuga/phone/usePhoneNav.ts");
  assert.equal(pageIdentity(route({ currentView: "discovery", destination: { searchQuery: "mono" } })), "search");
  assert.equal(pageIdentity(route({ currentView: "discovery", destination: { searchQuery: "mono tide" } })), "search");
  assert.equal(pageIdentity(route({ activeCollection: { type: "playlist", id: "p1" } })), "collection:playlist:p1");
  assert.equal(pageIdentity(route({ currentView: "library", destination: { libraryAlbumId: "a1" } })), "album:a1");
  assert.equal(pageIdentity(route({ currentView: "settings" })), "view:settings");
});

test("phone tabs: playlists light Playlists, mixes and charts light Discover, pages light none", async () => {
  const { tabOf } = await import("../src/sakuga/phone/usePhoneNav.ts");
  assert.equal(tabOf(route({ currentView: "now_playing" })), "home");
  assert.equal(tabOf(route({ currentView: "downloads" })), "library");
  assert.equal(tabOf(route({ activeCollection: { type: "playlist", id: "p" } })), "playlists");
  assert.equal(tabOf(route({ activeCollection: { type: "mix", id: "m" } })), "discovery");
  assert.equal(tabOf(route({ currentView: "stats" })), null);
  assert.equal(tabOf(route({ currentView: "settings" })), null);
});

test("Flow is a draggable bar from Familiar to Fresh: it shows 1 − familiar", async () => {
  const { FlowBar } = await import("../src/sakuga/phone/FlowBar.tsx");
  const html = renderToStaticMarkup(React.createElement(FlowBar, { value: 0.4, onChange() {}, active: false, pending: false, onToggleFlow() {} }));
  assert.match(html, /type="range"/);
  assert.match(html, /60% fresh/);
  assert.match(html, /value="0.6"/);
  assert.match(html, /Start Flow/);
  assert.match(read("src/sakuga/phone/FlowBar.tsx"), /onPointerUp=\{\(e\) => commit/, "the value is saved once, on release");
});

test("the phone remembers its shell only as a first-frame hint", async () => {
  const { phoneShellHint, rememberPhoneShell } = await import("../src/presentation/interfaceShell.ts");
  rememberPhoneShell("sakuga-dark");
  assert.equal(phoneShellHint(), "sakuga-dark");
  rememberPhoneShell(undefined);
  assert.equal(phoneShellHint(), "brutalist");
});

test("the phone layout keeps ticks out of the shell, windows its lists and animates only transform and opacity", () => {
  const shell = read("src/sakuga/phone/PhoneApp.tsx");
  assert.doesNotMatch(shell, /usePlaybackProgress|usePlaybackSelector/);
  assert.match(read("src/sakuga/phone/PhoneChrome.tsx"), /function MiniProgress[\s\S]*usePlaybackSelector/, "only the mini deck's line subscribes");
  assert.match(read("src/sakuga/phone/PhonePlayer.tsx"), /WindowedList/, "Up Next is windowed");
  for (const f of phoneFiles()) {
    const source = read(f);
    assert.doesNotMatch(source, /backdrop-filter|filter:\s*blur/, f);
    assert.doesNotMatch(source, /transition:[^;]*(width|height|top|left|margin|padding)/, f);
    assert.doesNotMatch(source, /new Audio\(|<audio/, f);
    if (f.endsWith(".css")) assert.ok(source.split("\n").length <= 500, `${f} stays under 500 lines`);
  }
});

test("every phone layer closes with Android Back, and both Settings offer Brutalist, Sakuga and Sakuga Dark", () => {
  const nav = read("src/sakuga/phone/usePhoneNav.ts");
  assert.match(nav, /stack\.push\("route"/);
  assert.match(nav, /stack\.push\("overlay"/);
  assert.match(read("src/sakuga/phone/backStack.ts"), /addEventListener\("popstate"/);
  assert.match(read("src/sakuga/phone/PhoneMenus.tsx"), /push\("overlay"/, "the song sheet has its own Back entry");
  for (const f of ["src/sakuga/phone/PhoneSettings.tsx", "src/presentation/mobile/settings/InterfaceStyleRows.tsx"]) {
    const source = read(f);
    for (const style of ["brutalist", "sakuga", "sakuga-dark"]) assert.match(source, new RegExp(`\\["${style}", "`), `${f}: ${style}`);
    assert.doesNotMatch(source, /\["spatial"/, `${f}: Spatial is desktop only`);
  }
  assert.match(read("src/presentation/mobile/MobileSettings.tsx"), /<InterfaceStyleRows \/>/);
});

test("the phone's shared overlays are drawn in Sakuga colours", () => {
  const tokens = read("src/styles/tokens.css");
  assert.match(tokens, /:root\[data-ui="sakuga"\]\[data-interface="mobile"\] \{[\s\S]*--m-paper: var\(--sk-paper\)/);
  assert.match(tokens, /--m-red: var\(--sk-acc\)/);
});

test("the status bar icons read on each phone interface: dark only over Sakuga's light paper", async () => {
  const { lightPageFor } = await import("../src/presentation/mobile/systemBars.ts");
  assert.equal(lightPageFor("sakuga"), true);
  assert.equal(lightPageFor("sakuga-dark"), false);
  assert.equal(lightPageFor("brutalist"), false);
  assert.match(read("src/main.tsx"), /matchSystemBars\(settings\.interface_style\)/);
  assert.match(read("src-tauri/src/platform/android.rs"), /android_set_system_bars,/);
  assert.match(read("plugins/kaze-media/android/src/main/java/org/intelligentmusicplayer/kazemedia/KazeMediaPlugin.kt"), /isAppearanceLightStatusBars = light/);
});

test("Home's top bar and pinned stage fill the screen exactly; the cover gives up height", () => {
  const css = read("src/sakuga/phone/styles/phone.css");
  assert.match(css, /\.skp-home \{[^}]*container-type: size/);
  assert.match(css, /\.skp-stage-pin \{[^}]*height: calc\(100cqh - var\(--skp-topbar\)\)/);
  assert.match(css, /\.skp-stage-art \.sk-cover--hero \{[^}]*height: 100%/);
});

test("Home's feed sheet grows with its rows, so its paper always covers the pinned stage", () => {
  assert.match(read("src/sakuga/phone/styles/phone.css"), /\.skp-feed \{[^}]*flex-shrink: 0/);
});

test("switching Sakuga ↔ Sakuga Dark in place recolours the status bar icons too", () => {
  assert.match(read("src/sakuga/phone/useThemeSystemBars.ts"), /matchSystemBars\(theme === "dark" \? "sakuga-dark" : "sakuga"\), \[theme\]/);
  assert.match(read("src/sakuga/phone/PhoneApp.tsx"), /useThemeSystemBars\(\);/);
});

test("card rows size from the column width on PC and phone, so wide cards never overlap the row below", () => {
  const grid = read("src/sakuga/CardGrid.tsx");
  assert.match(grid, /const ROW_HEIGHT = \(column: number\) => column \+ 61;/);
  assert.match(grid, /typeof rowHeight === "number" \? rowHeight : Math\.round\(rowHeight\(/);
  assert.match(read("src/sakuga/phone/PhoneCards.tsx"), /PHONE_CARD_ROW = \(column: number\) => column \+ 52/);
});

test("Settings previews keep their own look in either theme, and the Lyrics header fits its chip", () => {
  const screens = read("src/sakuga/phone/styles/phone-screens.css");
  assert.match(screens, /\.skp-style--sakuga \.skp-style-preview \{ background: var\(--sk-preview-paper\); \}/);
  assert.match(read("src/styles/tokens.css"), /--sk-preview-paper: #ffffff;/);
  assert.match(read("src/sakuga/phone/styles/phone-overlays.css"), /\.skp-lyrics > \.skp-topbar--page \{ grid-template-columns: auto minmax\(0, 1fr\) auto; \}/);
});

test("every tapped button bounces on the phone, from the click, so a quick tap shows it too", () => {
  assert.match(read("src/sakuga/phone/PhoneApp.tsx"), /^  usePressBounce\(\);$/m);
  assert.match(read("src/sakuga/phone/PhoneApp.tsx"), /styles\/phone-press\.css/);
  const css = read("src/sakuga/phone/styles/phone-press.css");
  assert.match(css, /\[data-bounce\] \{\s*animation: skp-bounce /);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
