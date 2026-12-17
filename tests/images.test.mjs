import assert from "node:assert/strict";
import test from "node:test";
import {
  imageIndex,
  imageOffset,
  imageSwipe,
} from "../projects/jsy-angular/src/media/image-state.ts";

test("Image identity follows the item through reorder, even when two records share a URL", () => {
  const front = { id: "front", src: "a.svg" };
  const detail = { id: "detail", src: "a.svg" };
  assert.equal(imageIndex([detail, front]).get("front"), 1);
  assert.equal(imageIndex([front, detail]).get("front"), 0);
  assert.throws(() => imageIndex([front, front]), /unique/);
  assert.throws(() => imageIndex([{ id: "  " }]), /non-empty/);
});

test("Only a clear horizontal gesture changes the image", () => {
  assert.equal(imageSwipe(-40, 10, false), 1);
  assert.equal(imageSwipe(-40, 10, true), -1);
  assert.equal(imageSwipe(40, -10, false), -1);
  for (const [x, y] of [
    [39, 0],
    [100, 100],
    [0, 200],
    [-60, -40],
  ])
    assert.equal(imageSwipe(x, y, false), 0);
});

test("Detail centres on the subject and clamps to the native scroll bounds", () => {
  assert.equal(imageOffset(1800, 600, "75%"), 1050);
  assert.equal(imageOffset(1800, 600, "75%", true), -150);
  assert.equal(imageOffset(1800, 600, "0%", true), -1200);
  assert.equal(imageOffset(1800, 600, "100%"), 1200);
  assert.equal(imageOffset(1800, 600, "center"), 600);
  assert.equal(imageOffset(320, 600, "50%", true), 0);
});
