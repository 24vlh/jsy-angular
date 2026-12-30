import assert from "node:assert/strict";
import test from "node:test";
import { carouselWindow } from "../projects/jsy-angular/src/media/range.ts";

const cards = (...starts) => starts.map((start) => ({ start, end: start + 100 }));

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
  assert.deepEqual(carouselWindow(cards(-102, 8, 118), 210), {
    range: { first: 2, last: 3, total: 3 },
    before: -102,
    after: 8,
  });
});

test("Subpixel rounding does not create an extra step or a phantom card", () => {
  assert.deepEqual(carouselWindow(cards(-5, 105, 215), 210), {
    range: { first: 1, last: 2, total: 3 },
    before: null,
    after: 105,
  });
  assert.deepEqual(carouselWindow(cards(-109.5, 0.5, 110.5), 210), {
    range: { first: 2, last: 3, total: 3 },
    before: -109.5,
    after: null,
  });
});
