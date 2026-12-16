import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canRateFile as canRate } from "../src/downloadsFolder.ts";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const KAZE = "/home/me/Music/Kaze";
const song = (file_path, format = "flac") => ({ id: "t", file_path, format });

test("songs from the user's own folders take no like or dislike", () => {
  assert.equal(canRate(song("/home/me/Music/fav/a.flac"), KAZE), false);
  assert.equal(canRate(song("/home/me/Music/Kaze Extras/a.flac"), KAZE), false, "a sibling folder is not Kaze's");
});

test("online songs and Kaze downloads can be rated", () => {
  assert.equal(canRate(song(`${KAZE}/a.m4a`), KAZE), true);
  assert.equal(canRate(song(`${KAZE}/a.m4a`), `${KAZE}/`), true);
  assert.equal(canRate(song("online://jiosaavn:x", "online"), KAZE), true);
  assert.equal(canRate(song("online://theirs"), KAZE), true, "another device's file: the backend decides");
  assert.equal(canRate({ id: "jiosaavn:x" }, KAZE), true, "a recommendation without a file");
  assert.equal(canRate(null, KAZE), false);
});

test("the rule follows the download folder from settings", () => {
  const rule = read("src/services/ratingRule.ts");
  assert.match(rule, /useSyncExternalStore\(subscribe, snapshot, snapshot\)/, "re-renders when the folder arrives");
  assert.match(read("src/hooks/app/useDownloadsSection.ts"), /setRatingDownloadsDir\(downloadsDir\)/);
  assert.equal(canRate({ id: "t", file_path: `${KAZE}/a.m4a` }, undefined), false, "unknown folder: every file counts as local");
});

test("every like and dislike control asks the rule (PC and phone)", () => {
  for (const file of [
    "src/components/NowPlayingBar.tsx",
    "src/components/views/LibraryView.tsx",
    "src/components/views/collection/CollectionTracks.tsx",
    "src/presentation/BrutalistDeck.tsx",
    "src/presentation/mobile/MobileApp.tsx",
    "src/presentation/mobile/MobileLyrics.tsx",
    "src/presentation/mobile/DeckParts.tsx",
    "src/presentation/mobile/CollectionRow.tsx",
    "src/presentation/mobile/LibraryPanes.tsx",
    "src/presentation/mobile/likeTrack.ts",
    "src/hooks/app/useLikes.ts",
  ]) assert.match(read(file), /canRate|useCanRate/, file);
});

test("local songs show no like or dislike at all (not greyed out)", () => {
  const sheets = read("src/presentation/mobile/sheets/TrackSheets.tsx");
  assert.match(sheets, /\{!t\.localFile && <SheetRow icon=\{<Heart/);
  assert.match(sheets, /\{!t\.localFile && <SheetRow icon=\{<ThumbsDown/);
  assert.match(read("src/components/NowPlayingBar.tsx"), /\{currentTrack && rateable && \(/);
  assert.match(read("src/presentation/BrutalistDeck.tsx"), /\{\(!track \|\| rateable\) && \(/);
  assert.match(read("src/presentation/BrutalistDeck.tsx"), /\{track && rateable && <NotInterestedButton/);
  assert.match(read("src/components/views/collection/CollectionTracks.tsx"), /\{rateable && <NotInterestedButton[\s\S]*\{rateable && <button/);
  assert.match(read("src/presentation/mobile/DeckParts.tsx"), /\{track && rateable && \(/);
  assert.match(read("src/presentation/mobile/MiniDeck.tsx"), /\{onLike && canLike && \(/);
  assert.match(read("src/presentation/mobile/MobileLyrics.tsx"), /\{rateable && \(/);
  assert.match(read("src/presentation/mobile/CollectionRow.tsx"), /trailing=\{localFile \? undefined/);
  for (const file of [
    "src/components/NotInterestedButton.tsx",
    "src/components/NowPlayingBar.tsx",
    "src/components/views/LibraryView.tsx",
    "src/components/views/collection/CollectionTracks.tsx",
    "src/presentation/BrutalistDeck.tsx",
    "src/presentation/mobile/DeckParts.tsx",
    "src/presentation/mobile/MobileLyrics.tsx",
    "src/presentation/mobile/MiniDeck.tsx",
  ]) assert.doesNotMatch(read(file), /disabled=\{!(rateable|canLike)\}|rateable=\{/, `${file} hides instead of disabling`);
});

test("while the download folder is unknown, files wait instead of counting as local", () => {
  const rule = read("src/services/ratingRule.ts");
  assert.match(rule, /useCanRate\(track[^)]*\): boolean \| undefined/);
  assert.match(rule, /if \(!dir && track\?\.file_path && !track\.file_path\.startsWith\("online:\/\/"\)\) return undefined;/);
});
