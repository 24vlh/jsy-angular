import assert from "node:assert/strict";
import test from "node:test";
import {
  readingIndex,
  readSections,
  sectionAt,
} from "../projects/jsy-angular/src/content/position.ts";

test("only distinct published sections count, even after an edition changes", () => {
  const ids = Object.freeze(["intro", "body", "end"]);
  const marks = Object.freeze(["appendix", "intro", "intro", "body"]);
  const index = readingIndex(ids);
  assert.deepEqual([...readSections(index, marks)], ["intro", "body"]);
  assert.deepEqual([...readSections(readingIndex(["body", "end"]), marks)], ["body"]);
  assert.equal(index.get("body"), 1);
  assert.equal(readSections(readingIndex([]), marks).size, 0);
});

test("a section without an ID of its own is left out", (t) => {
  t.mock.method(console, "error", () => {});
  assert.deepEqual(
    [...readingIndex(["a", "", "a b", "a", "c"])],
    [
      ["a", 0],
      ["c", 1],
    ],
  );
});

test("the reading line follows the viewport and clears a sticky masthead", () => {
  assert.equal(sectionAt([], 80, 600, false, -1), -1);
  assert.equal(sectionAt([350, 500], 80, 600, false, -1), 0);
  assert.equal(sectionAt([-10, 210, 310], 80, 600, false, -1), 1);
  assert.equal(sectionAt([-10, 210, 310], 0, 600, false, 1), 0);
  assert.equal(sectionAt([-30, 241], 80, 1440, false, -1), 0);
  assert.equal(sectionAt([-30, 95, 142], 80, 280, false, -1), 1);
});

test("a visible final link wins when there is too little space to align it", () => {
  const tops = [-120, 75, 235, 400];
  assert.equal(sectionAt(tops, 80, 480, true, 2), 2);
  assert.equal(sectionAt(tops, 80, 480, true, 1), 3);
  assert.equal(sectionAt(tops, 80, 480, true, -1), 3);
  assert.equal(sectionAt(tops, 80, 480, false, 2), 1);
});
