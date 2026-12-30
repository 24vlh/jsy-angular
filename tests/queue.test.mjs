import assert from "node:assert/strict";
import { test } from "node:test";
import {
  currentChapter,
  filmChapters,
  programme,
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

test("an entry that cannot be shown is left out", (t) => {
  const { mock } = t.mock.method(console, "error", () => {});
  const other = { ...episode, id: "other", poster: undefined, duration: undefined };
  assert.deepEqual(programme([episode, other]), [episode, other]);
  assert.deepEqual(programme([]), []);
  assert.equal(mock.callCount(), 0);
  for (const fields of [
    { id: " " },
    { href: "" },
    { title: " " },
    { id: "other" },
    { title: null },
  ])
    assert.deepEqual(programme([other, { ...episode, ...fields }]), [other]);
  // The same fault five times is told once.
  assert.equal(mock.callCount(), 1);
});

test("chapters follow observed time on either side of an exact boundary", () => {
  assert.deepEqual(
    [null, NaN, 0, 1, 7.24, 7.25, 12, 2].map((t) => currentChapter(chapters, t)),
    [-1, -1, -1, 0, 0, 1, 1, 0],
  );
  assert.equal(currentChapter([], 1), -1);
  for (const seconds of [-1, 1, 12, NaN, Infinity])
    assert.deepEqual(
      filmChapters({ ...episode, chapters: [chapters[0], { ...chapters[1], seconds }] }),
      [chapters[0]],
    );
  assert.deepEqual(filmChapters({ ...episode, chapters: [...chapters].reverse() }), chapters);
  assert.deepEqual(filmChapters(null), []);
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
