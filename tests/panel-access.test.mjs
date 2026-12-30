import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkAccess,
  readStatus,
  restoreAccess,
  startAccess,
  submitAccess,
} from "../projects/panel-pilot/src/access-state.ts";
import {
  initialSessions,
  inventoryLifetime,
  readSessions,
  reconcile,
  restoreSessions,
  revoke,
  targets,
} from "../projects/panel-pilot/src/session-state.ts";

const t = 90_000;
const out = startAccess(false);
const list = initialSessions(t);
const attempt = (reply) => submitAccess(out, true, reply, t);
const request = (response) => revoke(list, "desk", 1, response, t + 2);
const verify = (state) => reconcile(state, readSessions(state, t + 4), t + 5);

test("one request waits for the matching session across duplicate submits and reload", () => {
  for (const reply of ["received", "lost", "absent", "mismatch"]) {
    const pending = attempt(reply);
    assert.equal(pending.phase, "checking");
    assert.equal(submitAccess(pending, true, "received", t + 1), pending);
    const restored = restoreAccess(structuredClone(pending));
    const status = readStatus(restored);
    assert.equal(checkAccess(restored, { ...status, request: 0 }), restored);
    assert.equal(checkAccess(restored, { ...status, gateway: "Other" }), restored);
    const result = checkAccess(restored, status);
    assert.equal(result.phase, ["received", "lost"].includes(reply) ? "active" : "out");
    assert.equal(result.attempts, 1);
    assert.equal(checkAccess(result, status), result);
  }
  assert.throws(() => restoreAccess({ ...out, phase: "active" }));
  assert.throws(() => restoreAccess({ ...out, attempts: -1 }));
  assert.deepEqual(restoreAccess({ ...out, extra: "ignored" }), out);
});

test("rejected practice codes and provider limits prevent replays until the deadline", () => {
  const wrong = submitAccess(out, false, "received", t);
  assert.equal(wrong.phase, "out");
  assert.equal(wrong.failures, 1);
  for (const blocked of [submitAccess(wrong, false, "received", t + 2), attempt("limited")]) {
    const restored = restoreAccess(blocked);
    assert.ok(restored.retryAt > t);
    assert.equal(submitAccess(restored, true, "received", restored.retryAt - 1), restored);
    const next = submitAccess(restored, true, "received", restored.retryAt);
    assert.equal(next.phase, "checking");
    assert.equal(next.attempts, restored.attempts + 1);
  }
});

test("only the reviewed remote session can change and a receipt leaves the visible list untouched", () => {
  for (const id of targets) {
    const pending = revoke(list, id, 1, "accepted", t + 2);
    assert.equal(pending.observed, list.observed);
    assert.equal(pending.pending.target, id);
    assert.equal(revoke(pending, id, 1, "accepted", t + 3), pending);
    const after = verify(restoreSessions(structuredClone(pending), t + 3));
    assert.deepEqual(after.observed.states, { ...list.observed.states, [id]: "revoked" });
    assert.equal(after.pending, null);
    assert.equal(revoke(after, id, 2, "accepted", t + 6), after);
  }
  for (const id of ["here", "operator", "unknown", "constructor"])
    assert.equal(revoke(list, id, 1, "accepted", t + 2), list);
  assert.equal(revoke(list, "desk", 2, "accepted", t + 2), list);
  assert.equal(revoke(list, "desk", 1, "accepted", t + inventoryLifetime), list);
});

test("identical lost replies require a new observation to distinguish opposite outcomes", () => {
  const applied = request("lost");
  const missed = request("unchanged");
  assert.deepEqual(applied.pending, missed.pending);
  assert.deepEqual(applied.observed, missed.observed);
  assert.equal(verify(applied).observed.states.desk, "revoked");
  const active = verify(missed);
  assert.equal(active.observed.states.desk, "active");
  assert.equal(revoke(active, "desk", 1, "accepted", t + 7), active);
  assert.ok(revoke(active, "desk", 2, "accepted", t + 7).pending);
});

test("a session ending during review is never recorded as a revocation", () => {
  const ended = request("expired");
  assert.equal(verify(ended).observed.states.desk, "expired");
  const changed = { ...list, provider: { ...list.provider, desk: "expired" } };
  assert.equal(
    verify(revoke(changed, "desk", 1, "accepted", t + 1)).observed.states.desk,
    "expired",
  );
});

test("stale, pre-request, future, incomplete and foreign lists cannot settle a pending request", () => {
  const pending = request("accepted");
  const fresh = readSessions(pending, t + 3);
  for (const invalid of [
    { version: 1 },
    { observedAt: t + 1 },
    { observedAt: t + 6 },
    { subject: "other" },
    { states: { desk: "revoked" } },
    { states: { desk: "unknown", field: "active" } },
  ]) {
    assert.equal(reconcile(pending, { ...fresh, ...invalid }, t + 5), pending);
  }
  assert.equal(reconcile(pending, fresh, t + 3 + inventoryLifetime), pending);
  assert.throws(() =>
    restoreSessions({ ...pending, pending: { ...pending.pending, target: "here" } }, t + 4),
  );
  assert.throws(() => restoreSessions({ ...pending, provider: {} }, t + 4));
  assert.throws(() =>
    restoreSessions({ ...pending, observed: { ...fresh, subject: "other" } }, t + 4),
  );
});
