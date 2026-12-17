import assert from "node:assert/strict";
import test from "node:test";
import { Archive, review } from "../projects/docs/src/examples/outcomes/archive-results.service.ts";

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const app = new Archive();
  t.after(() => app.dispose());
  return app;
}
const row = (app, id) => app.view().snapshot.items.find((item) => item.id === id);
const scope = (app) => ({
  attemptId: app.active.attemptId,
  target: app.active.target,
  revision: app.revision,
});
const action = (app, id) => ({ ...scope(app), itemId: id, stageId: row(app, id).stageId });
const retry = (app, ...ids) => ({ ...scope(app), ids });

test("unknown delivery needs matching evidence before retry", (t) => {
  const app = setup(t);
  const successful = row(app, "tide");
  const other = row(app, "visibility");
  assert.equal(row(app, "wind").progress.value, undefined);
  app.retry(retry(app, "wind"));
  app.unrelated = true;
  const old = action(app, "wind");
  app.inspect(old);
  app.inspect(old);
  assert.equal(app.timers.size, 1);
  t.mock.timers.tick(1000);
  assert.equal(row(app, "wind").stageId, "unknown");
  assert.equal(row(app, "wind").action, "inspect");
  assert.match(row(app, "wind").detail, /ignored/);
  assert.deepEqual(row(app, "visibility"), other);
  app.inspect(old);
  assert.equal(app.timers.size, 0);
  app.inspect(action(app, "wind"));
  t.mock.timers.tick(1000);
  assert.equal(row(app, "wind").action, "retry");
  assert.equal(app.attempts.length, 1);
  assert.deepEqual(row(app, "tide"), successful);
});

test("a retry is atomic and restricted to the reviewed target, revision and failed IDs", (t) => {
  const app = setup(t);
  const valid = retry(app, "visibility");
  for (const patch of [
    { target: "Other" },
    { attemptId: "2" },
    { revision: 0 },
    { ids: [] },
    { ids: ["missing"] },
    { ids: ["visibility", "visibility"] },
    { ids: ["visibility", "wind"] },
    { ids: ["tide", "visibility"] },
  ])
    app.retry({ ...valid, ...patch });
  assert.equal(app.attempts.length, 1);
  assert.equal(row(app, "visibility").action, "retry");
  app.retry(valid);
  app.retry(valid);
  assert.equal(app.attempts.length, 2);
  assert.equal(app.active.parentAttemptId, "1");
  app.show("1");
  app.retry(valid);
  app.retry(retry(app, "visibility"));
  assert.equal(app.attempts.length, 2);
  assert.equal(row(app, "visibility").stageId, "failed");
  assert.equal(row(app, "visibility").action, undefined);
});

test("wrong evidence cannot advance another item, even if both copies have the same stage", (t) => {
  const app = setup(t);
  app.inspect(action(app, "wind"));
  t.mock.timers.tick(1000);
  const pair = retry(app, "wind", "visibility");
  assert.equal(review.plan(pair).scope, "Wind log, Visibility log");
  app.retry(pair);
  const expected = app.key(app.active, app.active.items[0]);
  for (const patch of [
    { itemId: "visibility" },
    { target: "Other" },
    { attemptId: "1" },
    { stageId: "copied" },
  ]) {
    assert.equal(app.receive(expected, { ...expected, ...patch }), false);
  }
  assert.deepEqual(
    app.active.items.map((r) => r.stageId),
    ["copying", "copying"],
  );
  t.mock.timers.tick(1000);
  assert.equal(app.receive(expected, expected), false);
  assert.equal(row(app, "wind").progress.value, 1);
  app.acknowledge(action(app, "wind"));
  assert.equal(row(app, "wind").stageId, "copied");
  t.mock.timers.tick(1000);
  assert.equal(row(app, "wind").stageId, "verified");
  assert.equal(row(app, "wind").progress.value, 2);
  const mark = action(app, "wind");
  app.acknowledge({ ...mark, stageId: "copied" });
  app.acknowledge({ ...mark, target: "Other" });
  assert.equal(row(app, "wind").action, "acknowledge");
  app.acknowledge(mark);
  assert.equal(row(app, "wind").stageId, "accepted");
  assert.equal(row(app, "visibility").stageId, "verified");
});

test("background work completes on its original attempt and cannot replace the selected history", (t) => {
  const app = setup(t);
  app.inspect(action(app, "wind"));
  t.mock.timers.tick(1000);
  app.retry(retry(app, "wind"));
  app.show("1");
  const original = app.view();
  t.mock.timers.tick(1000);
  t.mock.timers.tick(1000);
  assert.deepEqual(app.view(), original);
  app.retry(retry(app, "visibility"));
  assert.equal(app.active.attemptId, "3");
  assert.equal(app.active.parentAttemptId, "1");
  app.show("2");
  assert.equal(row(app, "wind").stageId, "verified");
  const mark = action(app, "wind");
  app.show("1");
  app.show("2");
  app.acknowledge(mark);
  assert.equal(row(app, "wind").stageId, "verified");
  app.dispose();
  t.mock.timers.tick(2000);
  assert.equal(app.attempts[2].items[0].stageId, "copying");
});
