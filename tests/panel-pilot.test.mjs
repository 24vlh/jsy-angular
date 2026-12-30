import assert from "node:assert/strict";
import { test } from "node:test";
import {
  blockers,
  canReverse,
  empty,
  lifetime,
  observe,
  resume,
  accept as submit,
  validProposal,
} from "../projects/panel-pilot/src/panel.ts";
import { dispatch, faults, prepare, sample } from "../projects/panel-pilot/src/simulator.ts";

const operator = "test-operator";
const proposal = (state, command, fault = "none") => prepare(state.last, command, operator, fault);
const accept = (state, command, id, now) =>
  submit(state, command, id, now, operator, proposal(state, command));
const t = 500_000;
const report = sample(empty, t, "normal", "none");
const initial = observe(empty, report, t);
const newer = { ...report, sequence: 2, observedAt: t + 2 };

test("only a fresh compatible reading from the intended gateway can open the workspace", () => {
  assert.equal(initial.last.device, "GW-07");
  for (const scenario of ["offline", "system", "identity", "contract", "stale", "access"]) {
    assert.equal(observe(empty, sample(empty, t, scenario, "none"), t), scenario);
  }
  for (const invalid of [
    { schema: 2 },
    { boot: 0 },
    { sequence: 1.5 },
    { memory: -1 },
    { cpu: NaN },
    { uptime: null },
    { access: "yes" },
    { service: "Other" },
    { running: "" },
    { available: "9.0.0" },
    { blocker: "constructor" },
  ]) {
    assert.equal(observe(empty, { ...report, ...invalid }, t), "contract");
  }
  assert.equal(observe(empty, report, t - 1), "stale");
  assert.equal(observe(empty, report, t + lifetime), "stale");
});

test("review IDs, deadlines, access and release prerequisites are checked again on submit", () => {
  const latest = observe(initial, newer, t + 2);
  assert.throws(() => accept(latest, "restart", 1, t + 3));
  assert.throws(() => accept(initial, "update", 1, t + lifetime));
  assert.throws(() =>
    accept({ ...initial, last: { ...report, access: "checking" } }, "restart", 1, t),
  );
  for (const blocker of Object.keys(blockers).filter((key) => key !== "none")) {
    const blocked = observe(empty, { ...report, blocker }, t);
    assert.throws(() => accept(blocked, "update", 1, t));
    const repaired = observe(blocked, newer, t + 2);
    assert.throws(() => accept(repaired, "update", 1, t + 2));
    assert.equal(accept(repaired, "update", 2, t + 2).pending.command, "update");
  }
});

test("acknowledgement never proves a version and competing requests cannot replace it", () => {
  const pending = accept(initial, "update", 1, t + 1);
  assert.equal(pending.last.running, "2.4.0");
  assert.throws(() => accept(pending, "restart", 1, t + 1));
  assert.throws(() => accept(pending, "update", 1, t + 1));
  const installed = {
    ...newer,
    running: "2.5.0",
    release: {
      ...newer.release,
      deployment: 1,
      reversible: true,
      receipt: { id: 1, command: "update", original: null, outcome: "applied" },
    },
  };
  for (const earlier of [{ sequence: 1 }, { observedAt: t + 1 }, { boot: 41 }, { uptime: 1 }]) {
    assert.equal(observe(pending, { ...installed, ...earlier }, t + 2), "stale");
  }
  assert.equal(observe(pending, { ...installed, device: "GW-08" }, t + 2), "identity");
  assert.equal(observe(pending, { ...installed, access: "checking" }, t + 2), "access");
  const waiting = observe(pending, newer, t + 2);
  assert.deepEqual(waiting.pending, pending.pending);
  const completed = observe(waiting, { ...installed, sequence: 3, observedAt: t + 3 }, t + 3);
  assert.equal(completed.pending, null);
  assert.throws(() => accept(completed, "update", 3, t + 4));
});

test("reconnect, a newer boot and working access on that boot require distinct evidence", () => {
  const state = accept(initial, "restart", 1, t + 1);
  assert.equal(observe(state, null, t + 2), "offline");
  assert.equal(observe(state, report, t + 2), "stale");
  const old = observe(state, newer, t + 2);
  assert.deepEqual(old.pending, state.pending);
  const probe = (before, sequence, boot, access = "ready") =>
    observe(
      before,
      { ...report, boot, sequence, access, uptime: 4, observedAt: t + sequence },
      t + sequence,
    );
  const fresh = probe(old, 3, 43);
  assert.deepEqual(fresh.pending, state.pending);
  assert.equal(probe(fresh, 4, 42), "stale");
  const waiting = probe(fresh, 4, 43, "checking");
  assert.deepEqual(waiting.pending, state.pending);
  const again = probe(waiting, 5, 44);
  assert.deepEqual(again.pending, state.pending);
  assert.equal(probe(again, 6, 44).pending, null);
});

test("a reopened tab uses its baseline without replaying either command", () => {
  let state = initial;
  for (const command of ["update", "restart"]) {
    const job = dispatch(proposal(state, command));
    state = accept(state, command, state.last.sequence, state.last.observedAt + 1);
    for (let i = 0; i < (command === "restart" ? 3 : 2); i++) {
      const now = state.last.observedAt + lifetime;
      const before = resume(structuredClone(state), now);
      assert.deepEqual(before, state);
      state = observe(before, sample(before, now, "normal", "none", job), now);
    }
    assert.equal(state.pending, null);
  }
  assert.equal(state.last.running, "2.5.0");
  assert.equal(state.last.boot, 43);
  assert.equal(state.last.access, "ready");
});

test("damaged tab state cannot supply a gateway or lower the pending boot baseline", () => {
  const state = accept(initial, "restart", 1, t);
  for (const raw of [
    null,
    {},
    { last: { ...report, device: "other" }, pending: null },
    ...[{ command: "reset" }, { boot: 1 }, { sequence: 4 }, { acceptedAt: t + 1 }].map(
      (change) => ({ ...state, pending: { ...state.pending, ...change } }),
    ),
  ]) {
    assert.throws(() => resume(raw, t));
  }
});

function read(state, job = null, scenario = "normal") {
  const now = state.last.observedAt + 10;
  const next = observe(state, sample(state, now, scenario, "none", job), now);
  assert.notEqual(typeof next, "string", String(next));
  return next;
}
function start(state, command) {
  const job = dispatch(proposal(state, command));
  const pending = accept(state, command, state.last.sequence, state.last.observedAt + 1);
  return { job, pending };
}
const update = start(initial, "update");
const staged = read(update.pending, update.job);
const deployed = read(staged, update.job);

test("recovery follows per-action decisions and needs a fresh matching report to lift a lock", () => {
  const locked = read(initial, null, "interrupted");
  assert.equal(validProposal(locked, "update", operator, proposal(locked, "update")), false);
  assert.throws(() => start(locked, "update"));
  assert.ok(start(locked, "restart").pending);
  assert.equal(observe(locked, report, t + 20), "stale");
  const repairing = read(locked);
  assert.throws(() => start(repairing, "restart"));
  assert.throws(() => start(repairing, "update"));
  assert.ok(start(read(repairing), "update").pending);
  assert.ok(start(read(initial, null, "advisory"), "update").pending);
  const missing = { ...report, release: { ...report.release, allowed: { update: true } } };
  assert.equal(observe(empty, missing, t), "contract");
});

test("a held job survives interrupted repair without resubmitting the update", () => {
  const locked = read(update.pending, update.job, "interrupted");
  const repairing = read(resume(locked, t + 11), update.job);
  assert.deepEqual(repairing.pending, update.pending.pending);
  assert.equal(repairing.last.release.receipt, null);
  const received = read(repairing, update.job);
  assert.equal(received.last.running, "2.4.0");
  assert.ok(canReverse(read(received, update.job)));
});

test("wrong decision paths, targets, versions, sessions and revisions never reach confirmation", () => {
  for (const [command, state] of [
    ["update", initial],
    ["restart", initial],
    ["rollback", deployed],
  ]) {
    const original = proposal(state, command);
    assert.ok(validProposal(state, command, operator, original));
    for (const bad of [
      null,
      {},
      ...Object.keys(faults)
        .filter((key) => key !== "none")
        .map((key) => proposal(state, command, key)),
      { ...original, from: "unknown" },
      { ...original, to: "other" },
    ]) {
      assert.equal(validProposal(state, command, operator, bad), false);
      assert.throws(() =>
        submit(state, command, state.last.sequence, state.last.observedAt, operator, bad),
      );
    }
    assert.throws(() =>
      submit(state, command, state.last.sequence, state.last.observedAt, "other", original),
    );
    const later = read(state);
    assert.throws(() =>
      submit(later, command, later.last.sequence, later.last.observedAt, operator, original),
    );
  }
});

test("the matching running deployment and an applied receipt are both required for rollback", () => {
  assert.equal(canReverse(initial), false);
  assert.equal(canReverse(staged), false);
  assert.equal(staged.last.release.receipt.outcome, "applied");
  assert.equal(canReverse(read(staged, update.job, "held")), false);
  assert.ok(canReverse(deployed));
  const noOrigin = observe(empty, deployed.last, deployed.last.observedAt);
  assert.equal(canReverse(noOrigin), false);
  const failure = read(update.pending, update.job, "failed");
  assert.equal(failure.pending, null);
  for (const unavailable of [
    failure,
    read(deployed, null, "irreversible"),
    read(deployed, null, "superseded"),
    read(deployed, null, "interrupted"),
  ]) {
    assert.equal(canReverse(unavailable), false);
    assert.throws(() => start(unavailable, "rollback"));
  }
  assert.throws(() => resume({ ...deployed, verified: 2 }, t + 100));
});

test("a reversal has its own identity and a receipt cannot establish the restored version", () => {
  const rollback = start(deployed, "rollback");
  assert.equal(rollback.job.original, update.job.id);
  assert.notEqual(rollback.job.id, update.job.id);
  assert.throws(() => start(rollback.pending, "rollback"));
  const staged = read(rollback.pending, rollback.job);
  assert.equal(staged.last.running, "2.5.0");
  assert.equal(staged.last.release.receipt.outcome, "applied");
  const held = read(staged, rollback.job, "held");
  assert.ok(held.pending);
  const restored = read(resume(held, t + 80), rollback.job);
  assert.equal(restored.last.running, "2.4.0");
  assert.equal(restored.pending, null);
  assert.equal(canReverse(restored), false);
  assert.ok(start(restored, "update").pending);
  const failed = read(rollback.pending, rollback.job, "failed");
  assert.equal(failed.last.running, "2.5.0");
  assert.equal(canReverse(failed), false);
  const time = t + 60;
  const raw = sample(held, time, "normal", "none", rollback.job);
  for (const invalid of [{ command: "update", original: null }, { id: 10 }, { original: 2 }]) {
    const receipt = { ...raw.release.receipt, ...invalid };
    assert.equal(observe(held, { ...raw, release: { ...raw.release, receipt } }, time), "receipt");
  }
  assert.equal(observe(held, { ...raw, device: "GW-08" }, time), "identity");
  assert.equal(observe(held, { ...raw, observedAt: t + 1 }, time), "stale");
});

test("a returned service version without a matching package result never closes a request", () => {
  const desired = deployed.last;
  for (const receipt of [null, { id: 2, command: "update", original: null, outcome: "applied" }]) {
    assert.equal(
      observe(update.pending, { ...desired, release: { ...desired.release, receipt } }, t + 20),
      "receipt",
    );
  }
  const rollback = start(deployed, "rollback");
  const pending = read(rollback.pending, rollback.job);
  const old = deployed.last.release.receipt;
  const response = sample(pending, t + 80, "held", "none", rollback.job);
  assert.equal(
    observe(pending, { ...response, release: { ...response.release, receipt: old } }, t + 80),
    "receipt",
  );
});
