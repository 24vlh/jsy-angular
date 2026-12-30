import assert from "node:assert/strict";
import test from "node:test";
import { tileAfter } from "../projects/jsy-angular/src/media/grid-state.ts";

test("the keys lead through a grid whose last row is short", () => {
  // Three rows of four, and two in the last one.
  const from = (at, key, rtl = false) => tileAfter(key, { at, columns: 4, count: 14, rtl });
  assert.equal(from(0, "ArrowRight"), 1);
  assert.equal(from(3, "ArrowRight"), 4);
  assert.equal(from(0, "ArrowLeft"), 0);
  assert.equal(from(13, "ArrowRight"), 13);
  assert.equal(from(5, "ArrowRight", true), 4);
  assert.equal(from(5, "ArrowDown"), 9);
  // Nothing stands below the third of this row, so the last one of the grid is next.
  assert.equal(from(10, "ArrowDown"), 13);
  assert.equal(from(12, "ArrowDown"), 12);
  assert.equal(from(12, "ArrowUp"), 8);
  assert.equal(from(2, "ArrowUp"), 2);
  assert.deepEqual([from(7, "Home"), from(7, "End")], [0, 13]);
  assert.equal(from(7, "PageDown"), null);
});
