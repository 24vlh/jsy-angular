import assert from "node:assert/strict";
import { test } from "node:test";
import { movesLine, placeAt } from "../projects/jsy-angular/src/media/compare-state.ts";

test("the line between two pictures stays on them", () => {
  const box = { left: 20, width: 200 };
  assert.deepEqual(
    [20, 120, 220].map((x) => placeAt(x, box)),
    [0, 50, 100],
  );
  assert.deepEqual(
    [-400, 900].map((x) => placeAt(x, box)),
    [0, 100],
  );
  assert.equal(placeAt(40, { left: 0, width: 0 }), 50);
});

test("a finger moves the line across and the page up and down", () => {
  assert.equal(movesLine(3, 4), null);
  assert.equal(movesLine(-9, 4), true);
  assert.equal(movesLine(5, -12), false);
  assert.equal(movesLine(8, 8), false);
});
