import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const taste = read("src/components/MusicTaste.tsx");
const artists = read("src/components/musicTaste/TasteArtistStep.tsx");
const chips = read("src/components/musicTaste/TasteChips.tsx");

test("PC Music Taste reuses the phone's load/save logic, so languages are saved", () => {
  assert.match(taste, /import \{ TASTE_GENRES, TASTE_LANGUAGES, useMusicTaste \} from "\.\.\/presentation\/mobile\/settings\/useMusicTaste";/);
  assert.match(taste, /const t = useMusicTaste\(userId, initial, onSaved\);/);
  assert.doesNotMatch(taste, /dispatchCommand/, "saving goes through the shared hook, which sends languages");
});

test("PC Music Taste has two steps: languages and genres, then artists", () => {
  assert.match(taste, /<TasteChips label="Languages" options=\{TASTE_LANGUAGES\}/);
  assert.match(taste, /<TasteChips label="Genres" options=\{TASTE_GENRES\}/);
  assert.match(taste, /onClick=\{\(\) => setStep\(2\)\}>Next</);
  assert.match(taste, /onClick=\{\(\) => setStep\(1\)\}>Back</);
  assert.match(taste, /<TasteArtistStep languages=\{t\.languages\}/);
  assert.match(taste, /t\.save\(!hasChoices\)/, "saving nothing counts as skipping");
  assert.match(taste, /className="taste-step" key=\{step\}/, "each step remounts, so it animates in");
});

test("PC Music Taste has no limits on languages, genres or artists", () => {
  for (const src of [taste, artists, chips]) {
    assert.doesNotMatch(src, /length >= 5|length < 5|up to five/i);
  }
  assert.match(artists, /\{selected\.length\} chosen/);
  assert.match(chips, /\{selected\.length\} selected/);
});

test("PC artist step suggests from the chosen languages and keeps every pick visible", () => {
  assert.match(artists, /useTasteArtistPicks\(languages, selected\[selected\.length - 1\]\)/);
  assert.match(artists, /const choices = mergeArtistChoices\(selected, /);
  assert.match(read("src/presentation/responsive.css"), /\.music-taste \.taste-artists \{ max-block-size: 36vh; overflow-y: auto;/);
});
