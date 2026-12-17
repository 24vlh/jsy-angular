import assert from "node:assert/strict";
import test from "node:test";
import { accept, initialOrder, refresh } from "../projects/docs/src/examples/reorder/tools.ts";
import { moveTo, readOrder, sameIds } from "../projects/jsy-angular/src/operations/order.ts";

test("moves across a fixed slot keep its position and report the next movable ID", () => {
  const orderedIds = Object.freeze(["a", "fixed", "b", "c", "end"]);
  const { ids, movable } = readOrder({ revision: 2, orderedIds, movableIds: ["a", "b", "c"] });
  assert.deepEqual(moveTo(ids, movable, "c", "a"), {
    orderedIds: ["c", "fixed", "a", "b", "end"],
    beforeId: "a",
  });
  assert.deepEqual(moveTo(ids, movable, "a", "c"), {
    orderedIds: ["b", "fixed", "c", "a", "end"],
    beforeId: null,
  });
  assert.deepEqual(ids, orderedIds);
  for (const [id, target] of [
    ["a", "fixed"],
    ["end", "c"],
    ["c", "c"],
    ["missing", "a"],
    ["a", "missing"],
  ]) {
    assert.equal(moveTo(ids, movable, id, target), null);
  }
});

test("reorder validates identity, including empty and single-item lists", () => {
  assert.throws(() => readOrder({ revision: 1, orderedIds: ["a", "a"] }), /unique/);
  for (const orderedIds of [[], ["a"], ["a", "b"]]) {
    const { ids, movable } = readOrder({ revision: 1, orderedIds });
    assert.deepEqual([...movable], ids);
    assert.ok(sameIds(ids, [...ids]));
    assert.equal(moveTo(ids, movable, "a", "a"), null);
  }
  assert.equal(sameIds(["a", "b"], ["b", "a"]), false);
  assert.equal(sameIds(["a"], ["a", "b"]), false);
});

test("the launcher accepts only a complete current proposal and preserves its last slot", () => {
  const initial = initialOrder();
  const proposed = {
    revision: initial.revision,
    orderedIds: ["files", "workspace", "records", "start"],
  };
  for (const ids of [
    ["files", "start"],
    ["workspace", "records", "records", "start"],
    ["files", "records", "other", "start"],
    ["start", "files", "workspace", "records"],
  ]) {
    assert.equal(accept(initial, { ...proposed, orderedIds: ids }), null);
  }
  const saved = accept(initial, proposed);
  assert.equal(accept(saved, proposed), null);
  assert.deepEqual(saved.orderedIds, proposed.orderedIds);
  proposed.orderedIds.reverse();
  assert.equal(saved.orderedIds[0], "files");
  const roundTrip = refresh(refresh(initial));
  assert.deepEqual(roundTrip.orderedIds, initial.orderedIds);
  assert.equal(
    accept(roundTrip, { revision: initial.revision, orderedIds: saved.orderedIds }),
    null,
  );
});
