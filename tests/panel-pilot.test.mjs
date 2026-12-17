import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accept,
  blockers,
  empty,
  lifetime,
  observe,
  resume,
} from "../projects/panel-pilot/src/panel.ts";
import { sample } from "../projects/panel-pilot/src/simulator.ts";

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
  const installed = { ...newer, running: "2.5.0" };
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
    state = accept(state, command, state.last.sequence, state.last.observedAt + 1);
    for (let i = 0; i < (command === "restart" ? 3 : 2); i++) {
      const now = state.last.observedAt + lifetime;
      const before = resume(structuredClone(state), now);
      assert.deepEqual(before, state);
      state = observe(before, sample(before, now, "normal", "none"), now);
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
