import assert from "node:assert/strict";
import test from "node:test";
import { spotShifts } from "../projects/jsy-angular/src/media/spot-state.ts";

const picture = { width: 400, height: 250 };
const number = (x, y, width = 28) => ({ x, y, width, height: 28 });

test("numbers that stand apart keep their place", () => {
  assert.deepEqual(
    spotShifts([number(10, 10), number(40, 10), number(10, 60)], picture),
    [0, 0, 0],
  );
  assert.deepEqual(spotShifts([], picture), []);
});

test("numbers at one place stand beside each other", () => {
  const three = [number(20, 50), number(20, 50), number(20, 50)];
  assert.deepEqual(spotShifts(three, picture), [0, 1, 2]);
  // Near the right edge the free side is on the left.
  assert.deepEqual(spotShifts([number(60, 50), number(60, 50)], picture), [0, -1]);
  // A long number needs two steps.
  assert.deepEqual(spotShifts([number(20, 50, 60), number(20, 50)], picture), [0, 2]);
});

test("a number at the edge counts from where it really stands", () => {
  // The first is held inside the picture, so one step from its own place would still touch it.
  assert.deepEqual(spotShifts([number(0, 0), number(1, 2)], picture), [0, 2]);
  assert.deepEqual(spotShifts([number(98, 50), number(98, 50)], picture), [0, -2]);
});

test("a row that is full goes on to the other side, and a tiny picture keeps the place", () => {
  const row = Array.from({ length: 12 }, () => number(50, 50));
  const shifts = spotShifts(row, picture);
  assert.equal(new Set(shifts).size, 12);
  assert.ok(Math.min(...shifts) < 0);
  assert.deepEqual(spotShifts([number(50, 50), number(50, 50)], { width: 20, height: 20 }), [0, 0]);
  assert.deepEqual(spotShifts([{ x: 5, y: 5, width: 0, height: 0 }], { width: 0, height: 0 }), [0]);
});
