import assert from "node:assert/strict";
import test from "node:test";
import { Schedule } from "../projects/docs/src/examples/review/report-schedule.service.ts";
import { expired, sameReview } from "../projects/jsy-angular/src/operations/review-state.ts";

test("the entire decision must still match, even with a recycled ID", () => {
  const { snapshot } = new Schedule().view();
  assert.ok(sameReview(snapshot, structuredClone(snapshot)));
  for (const patch of [
    { reviewId: 2 },
    { target: "Lagoon" },
    { scope: "One report" },
    { actor: "Observer" },
    { revision: "Revision 8" },
    { allowed: false },
    { phrase: undefined },
    { expiresAt: 200 },
    { blockers: ["Archive offline"] },
    { consequences: ["No delivery"] },
    { changes: [] },
    ...["label", "current", "proposed"].map((key) => ({
      changes: [{ ...snapshot.changes[0], [key]: "Different" }],
    })),
  ])
    assert.equal(sameReview(snapshot, { ...snapshot, ...patch }), false, JSON.stringify(patch));
});

test("a missing deadline is optional, a reached or malformed deadline blocks", () => {
  assert.equal(expired({}, 100), false);
  assert.equal(expired({ expiresAt: 101 }, 100), false);
  for (const expiresAt of [100, 99, NaN, Infinity]) assert.ok(expired({ expiresAt }, 100));
});

test("the host checks authority and rejects an old ID after returning to the same context", () => {
  const source = new Schedule();
  for (const condition of ["workspace", "account", "revision", "access"]) {
    const id = source.reviewId;
    source.change(condition);
    source.confirm(source.reviewId);
    source.change("original");
    source.confirm(id);
  }
  source.simulate("offline");
  source.confirm(source.reviewId);
  assert.equal(source.sequence, 0);
});

test("unknown delivery stays unknown until the same attempt and target are verified", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const source = new Schedule();
  source.simulate("lost");
  const id = source.reviewId;
  source.confirm(id);
  source.confirm(id);
  source.confirm(source.reviewId);
  assert.equal(source.attempt.kind, "pending");
  t.mock.timers.tick(1000);
  const original = source.attempt;
  assert.equal(original.kind, "unknown");
  source.confirm(source.reviewId);
  source.simulate("normal");
  source.change("workspace");
  source.inspect("R-2");
  t.mock.timers.tick(60000);
  assert.equal(source.attempt, original);
  const receipt = source.receipt;
  for (const wrong of [null, { ...receipt, attemptId: "R-2" }, { ...receipt, target: "Lagoon" }]) {
    source.receipt = wrong;
    source.inspect(original.attemptId);
    assert.equal(source.attempt.kind, "checking");
    t.mock.timers.tick(1000);
    assert.equal(source.attempt, original);
    assert.equal(source.verified, "Weekly");
  }
  source.receipt = receipt;
  source.inspect(original.attemptId);
  source.inspect(original.attemptId);
  t.mock.timers.tick(1000);
  assert.equal(source.verified, "Daily");
  assert.equal(source.revision, 8);
  assert.equal(source.sequence, 1);
  assert.equal(source.attempt, null);
  assert.match(source.message, /R-1 · Daily delivery verified/);
  source.confirm(id);
  assert.equal(source.sequence, 1);
});

test("a rejection preserves the schedule and leaving cancels pending example callbacks", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const source = new Schedule();
  source.simulate("rejected");
  const id = source.reviewId;
  source.confirm(id);
  t.mock.timers.tick(1000);
  source.confirm(id);
  assert.equal(source.attempt, null);
  assert.equal(source.verified, "Weekly");
  assert.match(source.message, /rejected/);
  source.simulate("normal");
  source.confirm(source.reviewId);
  source.dispose();
  t.mock.timers.tick(1000);
  assert.equal(source.verified, "Weekly");
});
