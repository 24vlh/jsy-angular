import assert from "node:assert/strict";
import { test } from "node:test";
import {
  currentChapter,
  programmeIndex,
  sameQueue,
} from "../projects/jsy-angular/src/media/queue-state.ts";

const chapters = [
  { title: "Begin", seconds: 1, href: "#start" },
  { title: "End", seconds: 7.25, href: "#end" },
];
const episode = {
  id: "coast",
  title: "Coast",
  href: "#film",
  duration: 12,
  poster: "still.png",
  chapters,
};

test("a programme index follows the same episode across insertions", () => {
  const prior = { ...episode, id: "earlier", chapters: undefined };
  assert.equal(programmeIndex([episode]).get(episode.id), 0);
  assert.equal(programmeIndex([prior, episode]).get(episode.id), 1);
  assert.equal(programmeIndex([]).size, 0);
  assert.throws(() => programmeIndex([episode, episode]), /unique/);
  for (const fields of [
    { id: " " },
    { href: "" },
    { poster: "" },
    { title: " " },
    { duration: 0 },
    { duration: Infinity },
  ])
    assert.throws(() => programmeIndex([{ ...episode, ...fields }]));
});

test("chapters follow observed time on either side of an exact boundary", () => {
  assert.deepEqual(
    [null, NaN, 0, 1, 7.24, 7.25, 12, 2].map((t) => currentChapter(chapters, t)),
    [-1, -1, -1, 0, 0, 1, 1, 0],
  );
  assert.equal(currentChapter([], 1), -1);
  for (const seconds of [-1, 0, 1, 12, NaN, Infinity])
    assert.throws(
      () => programmeIndex([{ ...episode, chapters: [chapters[0], { ...chapters[1], seconds }] }]),
      /chapter/,
    );
});

test("page replies are scoped to a programme, results window and cursor", () => {
  const r = { programmeId: "a", windowId: "west", cursor: "item" };
  assert.ok(sameQueue(r, "a", "west", "item"));
  for (const scope of [
    ["b", "west", "item"],
    ["a", "east", "item"],
    ["a", "west", "old"],
    ["a", "west", null],
  ])
    assert.equal(sameQueue(r, ...scope), false);
});
