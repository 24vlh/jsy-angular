import assert from "node:assert/strict";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { clock, spokenLength, validTime } from "../projects/jsy-angular/src/media/playback.ts";
import {
  captionFile,
  cueAt,
  videoCues,
  videoFiles,
  videoTracks,
} from "../projects/jsy-angular/src/media/player-state.ts";
import { verifyFilms } from "../scripts/css.mjs";

const source = {
  id: "film",
  title: "Two notes",
  src: "film.webm",
  duration: 3662.25,
  language: "en",
  cues: [
    { seconds: 0, text: "Red & blue  <notes> -->" },
    { seconds: 3661.5, text: "[Chime]" },
  ],
};

test("a clock shows whole seconds and never a bad value", () => {
  assert.deepEqual([0, 3.015, 59.9999, 60, 123.456, 3599, 3661.5, -4, NaN].map(clock), [
    "0:00",
    "0:03",
    "1:00",
    "1:00",
    "2:03",
    "59:59",
    "1:01:01",
    "0:00",
    "0:00",
  ]);
  assert.equal(validTime(0), true);
  for (const invalid of [-1, null, undefined, NaN, Infinity])
    assert.equal(validTime(invalid), false);
  assert.equal(spokenLength(200, "en"), "3\u00a0minutes 20\u00a0seconds");
  assert.equal(spokenLength(3600, "de"), "1\u00a0Stunde");
  assert.equal(spokenLength(0, "en"), "");
});

test("captions from the transcript have one line at a time and keep plain text", () => {
  const file = decodeURIComponent(captionFile(videoCues(source), source.duration).split(",")[1]);
  assert.deepEqual(file.trim().split("\n"), [
    "WEBVTT",
    "",
    "00:00:00.000 --> 01:01:01.499",
    "Red &amp; blue &lt;notes&gt; --&gt;",
    "",
    "01:01:01.500 --> 01:01:02.250",
    "[Chime]",
  ]);
  assert.match(
    decodeURIComponent(captionFile([{ seconds: 4, text: "Last" }])),
    /04\.000 --> 00:00:14/,
  );
});

test("a cue that cannot be shown leaves a gap and the others stay", () => {
  const [first, last] = source.cues;
  assert.deepEqual(videoCues({ ...source, cues: [last, first] }), [first, last]);
  for (const seconds of [-1, Infinity, NaN, 0, 0.0001, source.duration, source.duration + 2])
    assert.deepEqual(videoCues({ ...source, cues: [first, { seconds, text: "Odd" }, last] }), [
      first,
      last,
    ]);
  assert.deepEqual(videoCues({ ...source, cues: [{ seconds: 1, text: " " }, { seconds: 2 }] }), []);
  assert.deepEqual(videoCues({ ...source, cues: undefined }), []);
  assert.equal(videoCues({ ...source, duration: undefined }).length, 2);
});

test("the current line follows the time", () => {
  const cues = videoCues(source);
  assert.deepEqual(
    [null, 0, 3661.4, 3661.5].map((seconds) => cueAt(cues, seconds)?.seconds),
    [undefined, 0, 0, 3661.5],
  );
  assert.equal(cueAt([], 4), null);
});

test("own tracks come before captions from the transcript", () => {
  const track = { src: "film.vtt", language: "de", label: "Deutsch" };
  assert.deepEqual(videoTracks({ ...source, tracks: [track, { ...track, src: "" }] }, "en"), [
    track,
  ]);
  const [made] = videoTracks(source, "de");
  assert.deepEqual([made.language, made.label], ["en", "Englisch"]);
  assert.equal(
    videoTracks({ ...source, language: "not a language" }, "en")[0].label,
    "not a language",
  );
  assert.deepEqual(videoTracks({ ...source, cues: [] }, "en"), []);
});

test("the best file comes first and the usual one last", () => {
  const small = { src: "film.av1.webm", type: "video/webm" };
  assert.deepEqual(videoFiles({ ...source, sources: [small, { src: "" }] }), [
    small,
    { src: "film.webm", type: undefined },
  ]);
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
