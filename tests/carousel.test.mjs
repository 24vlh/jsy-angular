import assert from "node:assert/strict";
import test from "node:test";
import { carouselIds, carouselWindow } from "../projects/jsy-angular/src/media/range.ts";

const cards = (...starts) => starts.map((start) => ({ start, end: start + 100 }));

test("A list has stable, unique destination keys", () => {
  assert.deepEqual(carouselIds(["night", "dawn"]), ["night", "dawn"]);
  assert.throws(() => carouselIds(["night", "night"]), /unique/);
  assert.throws(() => carouselIds(["   "]), /non-empty/);
});

test("An empty or hidden carousel has no visible interval", () => {
  assert.equal(carouselWindow([], 100), null);
  assert.equal(carouselWindow(cards(0, 110), 0), null);
  assert.deepEqual(carouselWindow(cards(0, 110), 210), {
    range: { first: 1, last: 2, total: 2 },
    before: null,
    after: null,
  });
});

test("An incomplete swipe counts both edges and aligns the nearest card in either direction", () => {
  assert.deepEqual(carouselWindow(cards(-150, -40, 70, 180), 210), {
    range: { first: 2, last: 4, total: 4 },
    before: -40,
    after: 70,
  });
  assert.deepEqual(carouselWindow(cards(-105, 5, 115), 210), {
    range: { first: 2, last: 3, total: 3 },
    before: -105,
    after: 5,
  });
});

test("Subpixel rounding does not create an extra step or a phantom card", () => {
  assert.deepEqual(carouselWindow(cards(-1.25, 108.75, 218.75), 210), {
    range: { first: 1, last: 2, total: 3 },
    before: null,
    after: 108.75,
  });
  assert.deepEqual(carouselWindow(cards(-109.5, 0.5, 110.5), 210), {
    range: { first: 2, last: 3, total: 3 },
    before: -109.5,
    after: null,
  });
});
