import assert from "node:assert/strict";
import test from "node:test";
import { nextWidth, readWidth, widthWithin } from "../projects/jsy-angular/src/data/list-width.ts";

const widths = { min: 28, max: 60, usual: 36 };

test("The share of a list is a whole number inside its limits", () => {
  assert.equal(widthWithin(widths, null), 36);
  assert.equal(widthWithin(widths, 41.6), 42);
  assert.equal(widthWithin(widths, -400), 28);
  assert.equal(widthWithin(widths, 400), 60);
});

test("Limits that leave no room for a side are refused", () => {
  for (const wrong of [
    { min: 0, max: 60, usual: 36 },
    { min: 28, max: 100, usual: 36 },
    { min: 40, max: 60, usual: 36 },
    { min: 28, max: 30, usual: 36 },
    { min: Number.NaN, max: 60, usual: 36 },
  ])
    assert.throws(() => widthWithin(wrong, 36), RangeError);
});

test("One press after the other goes through four widths and starts again", () => {
  const seen = [];
  for (let share = 36; seen.length < 4; seen.push(share)) share = nextWidth(widths, share);
  assert.deepEqual(seen, [48, 60, 28, 36]);
  // From a width that somebody dragged it goes to the next larger one.
  assert.equal(nextWidth(widths, 40), 48);
  // Without room between them every press still leads somewhere.
  assert.equal(nextWidth({ min: 30, max: 30, usual: 30 }, 30), 30);
});

test("A kept width counts only when it is a number", () => {
  assert.equal(readWidth("42"), 42);
  for (const text of [null, "", "wide", "4e1", "-5", "420", " 42", "36.5"])
    assert.equal(readWidth(text), null);
});
