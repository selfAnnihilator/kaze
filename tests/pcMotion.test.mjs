import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const css = read("src/presentation/pc-motion.css");

test("PC motion is wired in and scoped to both PC looks, never the phone", () => {
  assert.match(read("src/App.tsx"), /import "\.\/presentation\/pc-motion\.css";/);
  for (const rule of css.match(/^[^@/\s}][^{]*\{/gm)) {
    assert.match(rule, /\.kaze-interface:is\(\[data-interface="brutalist"\], \[data-interface="spatial"\]\)/, rule);
  }
});

test("PC screens, sections and popups animate in", () => {
  assert.match(css, /\.main-content > :not\(\.interface-toolbar\) \{\s*animation: pc-fade/);
  assert.match(css, /\.main-content > :not\(\.interface-toolbar\) > :nth-child\(-n \+ 8\) \{\s*animation: pc-rise/);
  assert.match(css, /:is\(\.modal-content, \.modal-card-anim\) \{ animation: pc-pop/);
  assert.match(css, /\.press-fullscreen \{ animation: pc-sheet/);
  assert.match(read("src/components/modals/AuthModal.tsx"), /className="modal-card-anim"/);
});

test("PC motion only animates opacity, translate and scale", () => {
  for (const frames of css.match(/@keyframes [^{]+\{[^}]*\}/g)) {
    const props = [...frames.matchAll(/([a-z-]+):/g)].map((m) => m[1]);
    for (const p of props) assert.ok(["opacity", "translate", "scale"].includes(p), `${p} in ${frames}`);
  }
  assert.doesNotMatch(css, /backdrop-filter|filter:/);
});

test("PC loading feedback: spinners spin, loading and buffering pulse, both looks only", () => {
  const loading = read("src/presentation/pc-loading.css");
  assert.match(read("src/App.tsx"), /import "\.\/presentation\/pc-loading\.css";/);
  const rules = loading.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@keyframes [^{]+\{[^}]*\}\s*\}?/g, "").replace(/@media[^{]+\{/g, "");
  for (const rule of rules.match(/^\s*[^\s}][^{]*\{/gm)) {
    assert.match(rule, /\.kaze-interface:is\(\[data-interface="brutalist"\], \[data-interface="spatial"\]\)/, rule);
  }
  assert.match(loading, /\.animate-spin \{\s*animation: spin var\(--duration-long\) linear infinite;/);
  assert.match(loading, /@keyframes kaze-pulse/, "the update banner's pulse exists");
  assert.match(loading, /\.loading-pulse,\s*[^{]*\[data-buffering\] input \{\s*animation: pc-pulse/);
  assert.match(loading, /prefers-reduced-motion: reduce[\s\S]*animation: none/);
  for (const frames of loading.match(/@keyframes [^{]+\{[^}]*\}/g)) {
    for (const [, p] of frames.matchAll(/([a-z-]+):/g)) assert.ok(["opacity", "translate", "scale"].includes(p), `${p} in ${frames}`);
  }
  assert.doesNotMatch(loading, /backdrop-filter|filter:/);
  assert.match(read("src/components/NowPlayingProgressBar.tsx"), /data-buffering=\{buffering \|\| undefined\}/);
  assert.match(read("src/components/NowPlayingBar.tsx"), /buffering=\{isLoading\}/);
  assert.match(read("src/presentation/BrutalistDeck.tsx"), /buffering=\{p\.isLoading\}/);
  assert.match(read("src/presentation/useVisualActivity.ts"), /\.loading-pulse, \[data-buffering\] input/);
});
