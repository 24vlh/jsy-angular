import assert from "node:assert/strict";
import test from "node:test";
import {
  offeredRetries,
  uniqueOutcomes,
} from "../projects/jsy-angular/src/operations/outcomes-state.ts";

const item = (id, action) => ({ id, label: id, status: "Failed", action });

test("two results with one ID never stop the page", () => {
  const first = item("wind", "retry");
  const { items, twice } = uniqueOutcomes([first, item("tide"), item("wind")]);
  assert.deepEqual(
    items.map(({ id }) => id),
    ["wind", "tide"],
  );
  assert.equal(items[0], first);
  assert.equal(twice, "wind");
  assert.equal(uniqueOutcomes([first]).twice, null);
});

test("a tick counts only while its item offers a retry, in the order of the list", () => {
  const ticked = new Set(["wave", "wind", "gone"]);
  const items = [item("wind", "retry"), item("tide", "retry"), item("wave", "retry")];
  assert.deepEqual(offeredRetries(items, ticked), ["wind", "wave"]);
  assert.deepEqual(offeredRetries([item("wind"), item("wave", "inspect")], ticked), []);
});
