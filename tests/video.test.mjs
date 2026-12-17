import assert from "node:assert/strict";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { captionUrl, clock, validTime } from "../projects/jsy-angular/src/media/player-state.ts";
import { verifyFilms } from "../scripts/css.mjs";

const source = {
  id: "film",
  revision: "1",
  src: "film.webm",
  duration: 3662.25,
  captions: { language: "en", label: "English" },
  cues: [
    { seconds: 0, text: "Red & blue  <notes> -->" },
    { seconds: 3661.5, text: "[Chime]" },
  ],
};

test("cue times stay distinct at millisecond, minute and hour boundaries", () => {
  assert.deepEqual([0, 3.015, 59.9999, 60, 3599, 3661.5].map(clock), [
    "0:00",
    "0:03.015",
    "1:00",
    "1:00",
    "59:59",
    "1:01:01.5",
  ]);
  assert.equal(validTime(0), true);
  for (const invalid of [-1, null, NaN, Infinity]) assert.equal(validTime(invalid), false);
});
test("generated WebVTT has one active line at each cue and preserves plain text", () => {
  const track = decodeURIComponent(captionUrl(source).split(",")[1]);
  assert.deepEqual(track.trim().split("\n"), [
    "WEBVTT",
    "",
    "00:00:00.000 --> 01:01:01.499 line:48%",
    "Red &amp; blue &lt;notes&gt; --&gt;",
    "",
    "01:01:01.500 --> 01:01:02.250 line:48%",
    "[Chime]",
  ]);
  assert.equal(
    captionUrl({ ...source, captions: { ...source.captions, src: "film.vtt" } }),
    "film.vtt",
  );
});
test("invalid sources and ambiguous or empty transcript cues fail before playback", () => {
  for (const change of [
    { id: " " },
    { revision: "" },
    { src: "" },
    { duration: Infinity },
    { cues: [] },
  ])
    assert.throws(() => captionUrl({ ...source, ...change }));
  for (const seconds of [-1, Infinity, NaN, 0, 0.0001, source.duration, source.duration + 2])
    assert.throws(
      () => captionUrl({ ...source, cues: [source.cues[0], { seconds, text: "Invalid" }] }),
      /increasing/,
    );
  assert.throws(() => captionUrl({ ...source, cues: [...source.cues].reverse() }), /increasing/);
  assert.throws(() => captionUrl({ ...source, cues: [{ seconds: 1, text: " " }] }), /non-empty/);
});
test("only the approved guide films and posters pass integrity verification", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "guide-films-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await cp(".cache/guide/films", dir, { recursive: true });
  await verifyFilms(dir);
  await writeFile(join(dir, "outer-pier.webm"), "changed");
  await assert.rejects(verifyFilms(dir), /film or poster/);
  await writeFile(join(dir, "extra.png"), "unreviewed");
  await assert.rejects(verifyFilms(dir), /Unexpected guide media/);
});
