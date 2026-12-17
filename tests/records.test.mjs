import assert from "node:assert/strict";
import test from "node:test";
import { RecordDesk } from "../projects/docs/src/examples/record-inspector/archive-desk.service.ts";

test("ignore old requests and reject a batch containing an ineligible record", () => {
  const desk = new RecordDesk();
  const original = desk.view().snapshot;
  desk.toggle({ revision: original.revision, id: "B24" });
  const selected = desk.view().snapshot;
  desk.filter("Pier");
  desk.toggle({ revision: selected.revision, id: "P08" });
  desk.inspect({ revision: selected.revision, id: "P08" });
  desk.change("select", { revision: selected.revision, ids: ["P08"] });
  desk.change("clear", { revision: selected.revision, ids: ["B24"] });
  const filtered = desk.view().snapshot;
  assert.equal(filtered.revision, selected.revision + 1);
  assert.equal(filtered.activeId, "B12");
  assert.deepEqual(filtered.checkedIds, ["B24"]);
  assert.deepEqual(original.checkedIds, []);
  desk.change("select", { revision: filtered.revision, ids: ["P08", "B12"] });
  assert.deepEqual(desk.view().snapshot, filtered);
  desk.filter("");
  desk.change("select", { revision: desk.revision, ids: ["P08", "R19"] });
  desk.change("clear", { revision: desk.revision, ids: ["B24"] });
  assert.deepEqual(desk.view().snapshot.checkedIds, ["B24"]);
});

test("reconcile a hidden selection against the new archive even with no visible rows", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const desk = new RecordDesk();
  desk.toggle({ revision: desk.revision, id: "B24" });
  desk.inspect({ revision: desk.revision, id: "R19" });
  desk.refresh();
  desk.filter("missing");
  t.mock.timers.tick(2500);
  const { snapshot, selected, inspected } = desk.view();
  assert.deepEqual(snapshot.items, []);
  assert.deepEqual(snapshot.checkedIds, ["B12"]);
  assert.equal(selected[0].id, "B12");
  assert.equal(snapshot.activeId, null);
  assert.equal(inspected, undefined);
});

test("a reply cannot follow a round trip to the same archive or run after disposal", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const desk = new RecordDesk();
  desk.refresh();
  desk.open("River");
  desk.open("Coast");
  const returned = desk.view();
  t.mock.timers.tick(2500);
  assert.deepEqual(desk.view(), returned);
  desk.refresh();
  const revision = desk.revision;
  desk.dispose();
  t.mock.timers.tick(2500);
  assert.equal(desk.revision, revision);
});
