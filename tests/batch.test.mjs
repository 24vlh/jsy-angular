import assert from "node:assert/strict";
import test from "node:test";
import { StationRun } from "../projects/docs/src/examples/batch/station-rollout.service.ts";

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const app = new StationRun();
  t.after(() => app.dispose());
  return app;
}

function selectAll(app) {
  const { revision, items } = app.selection();
  app.change("select", { revision, ids: items.map((item) => item.id) });
}
function scope(app) {
  const { target, attemptId, revision } = app.history()[0];
  return { target, attemptId, revision };
}

test("a stale selection or review cannot change the confirmed scope", (t) => {
  const app = setup(t);
  app.apply(app.review().reviewId);
  assert.equal(app.history().length, 0);
  selectAll(app);
  const old = app.review();
  const revision = app.selection().revision;
  app.filter("Bay");
  app.change("clear", { revision, ids: ["pier", "point", "inlet"] });
  app.record("toggle", { revision, id: "bay" });
  assert.equal(app.review().changes.length, 4);
  assert.equal(app.review().changes.filter((row) => row.label.includes("Hidden")).length, 3);
  app.change("clear", {
    revision: app.selection().revision,
    ids: ["pier", "point", "inlet", "bay"],
  });
  assert.deepEqual(app.selection().checkedIds, ["bay"]);
  app.apply(old.reviewId);
  assert.equal(app.history().length, 0);
  const current = app.review().reviewId;
  app.apply(current);
  app.apply(current);
  assert.equal(app.history().length, 1);
  assert.ok(app.busy());
  t.mock.timers.tick(1000);
  assert.equal(app.summary(), "1 of 1 applied · 0 failed");
});

test("unknown work stays unresolved until the receipt and request match", (t) => {
  const app = setup(t);
  selectAll(app);
  app.apply(app.review().reviewId);
  t.mock.timers.tick(1000);
  const request = () => ({ ...scope(app), itemId: "point", stageId: "schedule" });
  const original = request();
  const receipt = { ...original, interval: 15 };
  for (const wrong of [
    { target: "other" },
    { attemptId: "2" },
    { itemId: "bay" },
    { stageId: "report" },
    { interval: 60 },
  ]) {
    app.reconcile(request(), { ...receipt, ...wrong });
    assert.equal(app.unknown(), 1);
    assert.ok(app.history()[0].items.every((item) => item.action !== "retry"));
    app.retry({ ...scope(app), ids: ["pier"] });
    assert.equal(app.history().length, 1);
  }
  app.reconcile(original);
  app.reconcile({ ...request(), stageId: "report" });
  assert.equal(app.unknown(), 1);
  app.reconcile(request());
  assert.equal(app.summary(), "2 of 4 applied · 2 failed");
  assert.deepEqual(
    app
      .history()[0]
      .items.filter((item) => item.action === "retry")
      .map((item) => item.id),
    ["pier", "inlet"],
  );
});

test("a retry validates every ID, preserves evidence and links only eligible failures", (t) => {
  const app = setup(t);
  selectAll(app);
  app.apply(app.review().reviewId);
  t.mock.timers.tick(1000);
  app.reconcile({ ...scope(app), itemId: "point", stageId: "schedule" });
  const first = app.history()[0];
  const retry = { ...scope(app), ids: ["pier"] };
  for (const wrong of [
    { target: "other" },
    { attemptId: "2" },
    { revision: 1 },
    { ids: [] },
    { ids: ["pier", "pier"] },
    { ids: ["inlet", "point"] },
    { ids: ["bay"] },
    { ids: ["elsewhere"] },
  ]) {
    assert.equal(app.retryPlan({ ...retry, ...wrong }).allowed, false);
    app.retry({ ...retry, ...wrong });
  }
  assert.equal(app.history().length, 1);
  assert.equal(app.retryPlan(retry).allowed, true);
  app.retry(retry);
  app.retry(retry);
  const pending = { ...scope(app), ids: ["inlet"] };
  app.retry(pending);
  assert.equal(app.history().length, 2);
  t.mock.timers.tick(1000);
  app.retry(pending);
  app.retry({ ...scope(app), ids: ["pier"] });
  assert.equal(app.history().length, 2);
  const [parent, child] = app.history();
  assert.equal(parent.items[1].evidence, first.items[1].evidence);
  assert.equal(child.parentAttemptId, parent.attemptId);
  assert.deepEqual(
    child.items.map((row) => row.id),
    ["pier"],
  );
  assert.equal(child.items[0].status, "Applied");
  assert.equal(parent.items[3].action, "retry");
  assert.equal(app.summary(), "3 of 4 applied · 1 failed");
});

test("reset invalidates in-flight work, and two failures can be retried together", (t) => {
  const app = setup(t);
  selectAll(app);
  const old = app.review().reviewId;
  app.apply(old);
  const id = scope(app).attemptId;
  app.reset();
  t.mock.timers.tick(1000);
  assert.equal(app.history().length, 0);
  app.change("select", { revision: app.selection().revision, ids: ["pier", "inlet"] });
  app.apply(old);
  assert.equal(app.history().length, 0);
  app.apply(app.review().reviewId);
  assert.notEqual(scope(app).attemptId, id);
  t.mock.timers.tick(1000);
  app.retry({ ...scope(app), ids: ["pier", "inlet"] });
  t.mock.timers.tick(1000);
  assert.equal(app.summary(), "2 of 2 applied · 0 failed");
  assert.equal(app.history().length, 2);
});
