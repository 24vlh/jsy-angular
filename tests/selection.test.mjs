import assert from "node:assert/strict";
import test from "node:test";
import { JsySelection } from "../projects/jsy-angular/src/selection.ts";

const page = ["a", "b", "c", "d"];

test("a selection never changes in place", () => {
  const one = JsySelection.none.toggle("a");
  assert.equal(JsySelection.none.empty, true);
  assert.equal(one.has("a"), true);
  assert.equal(one.toggle("a").empty, true);
  assert.equal(one.has("a"), true);
});

test("every match keeps its exceptions over pages that are not loaded", () => {
  const all = JsySelection.everything.toggle("b");
  assert.equal(all.has("b"), false);
  assert.equal(all.has("on another page"), true);
  assert.equal(all.count(312), 311);
  assert.equal(all.shown(page), "some");
  assert.deepEqual(all.hidden(page), []);
  assert.equal(all.set(["b"], true).shown(page), "all");
});

test("Shift gives a range the state of the last row, in both directions", () => {
  const down = JsySelection.of(["a"]).range(page, "a", "c");
  assert.deepEqual([...down.ids], ["a", "b", "c"]);
  assert.deepEqual([...down.range(page, "d", "b").ids], ["a"]);
  // The first row left the page with a filter.
  assert.deepEqual([...JsySelection.none.range(page, "gone", "b").ids], ["b"]);
  assert.equal(down.range(page, "a", "gone"), down);
});

test("hidden and removed records are told apart", () => {
  const chosen = JsySelection.of(["a", "z"]);
  assert.deepEqual(chosen.hidden(page), ["z"]);
  assert.equal(chosen.count(4), 2);
  assert.deepEqual([...chosen.without(["z"]).ids], ["a"]);
  assert.equal(chosen.without(["y"]), chosen);
  assert.equal(chosen.set(["a"], true), chosen);
  assert.equal(chosen.set(["b"], false), chosen);
  assert.equal(JsySelection.none.shown([]), "none");
});
