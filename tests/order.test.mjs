import assert from "node:assert/strict";
import test from "node:test";
import { accept, tools } from "../projects/docs/src/examples/reorder/tools.ts";
import { edgeSpeed, moveTo, readOrder, sameIds } from "../projects/jsy-angular/src/data/order.ts";

test("a move across a fixed entry keeps its slot and names the next entry that can move", () => {
  const order = Object.freeze(["a", "fixed", "b", "c", "end"]);
  const { ids, movable } = readOrder(order, ["fixed", "end"]);
  assert.deepEqual(moveTo(ids, movable, "c", "a"), {
    order: ["c", "fixed", "a", "b", "end"],
    beforeId: "a",
  });
  assert.deepEqual(moveTo(ids, movable, "a", "c"), {
    order: ["b", "fixed", "c", "a", "end"],
    beforeId: null,
  });
  assert.deepEqual(ids, order);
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

test("short lists and an entry that arrives twice do no harm", () => {
  assert.deepEqual(readOrder(["a", "b", "a"]).ids, ["a", "b"]);
  assert.deepEqual([...readOrder(["a"], ["gone"]).movable], ["a"]);
  for (const order of [[], ["a"], ["a", "b"]]) {
    const { ids, movable } = readOrder(order);
    assert.deepEqual([...movable], ids);
    assert.ok(sameIds(ids, [...ids]));
    assert.equal(moveTo(ids, movable, "a", "a"), null);
  }
  assert.equal(sameIds(["a", "b"], ["b", "a"]), false);
  assert.equal(sameIds(["a"], ["a", "b"]), false);
});

test("a drag scrolls only near an edge, faster towards it and never beyond the top speed", () => {
  assert.equal(edgeSpeed(300, 0, 600), 0);
  assert.equal(edgeSpeed(48, 0, 600), 0);
  assert.ok(edgeSpeed(20, 0, 600) < 0);
  assert.ok(edgeSpeed(590, 0, 600) > edgeSpeed(560, 0, 600));
  assert.equal(edgeSpeed(-500, 0, 600), edgeSpeed(0, 0, 600));
  assert.equal(edgeSpeed(5000, 0, 600), edgeSpeed(600, 0, 600));
  // A list that is not open has no height.
  assert.equal(edgeSpeed(0, 0, 0), 0);
});

test("the shortcuts accept the same tools in another order and keep Guide last", () => {
  const order = tools.map((tool) => tool.id);
  assert.deepEqual(accept(order, ["files", "workspace", "records", "start"]), [
    "files",
    "workspace",
    "records",
    "start",
  ]);
  for (const ids of [
    ["files", "start"],
    ["workspace", "records", "records", "start"],
    ["files", "records", "other", "start"],
    ["start", "files", "workspace", "records"],
  ])
    assert.equal(accept(order, ids), null);
});
