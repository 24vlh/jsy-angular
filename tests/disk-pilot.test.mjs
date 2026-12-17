import assert from "node:assert/strict";
import { test } from "node:test";
import {
  apply,
  canRetry,
  disks,
  initial,
  matches,
  restore,
} from "../projects/disk-pilot/src/recovery.ts";

const [atlas, beacon, cinder, delta] = disks;
const connect = (state, targets, parent) =>
  apply(state, { kind: "submit", time: 123456, targets, parent });
const pending = connect(initial(), [atlas, beacon, cinder]);
const replies = pending.attempts[0].rows.map(({ request }) => ({
  ...request,
  result: request.device === beacon.device ? "busy" : "connected",
}));
const deliver = { kind: "deliver", attempt: "Attempt 1", receipts: replies.slice(0, 2) };
const mixed = apply(pending, deliver);
const check = { kind: "check", attempt: "Attempt 1", request: replies[2].id, receipts: replies };
const released = apply(mixed, { kind: "release" });
const settled = apply(released, check);
const retry = (state, targets = [beacon]) => connect(state, targets, "Attempt 1");

test("reopening a pending attempt preserves the exact requests and cannot dispatch twice", () => {
  const reopened = restore(structuredClone(pending));
  assert.deepEqual(reopened, pending);
  assert.throws(() => connect(reopened, [atlas]));
  assert.throws(() => apply(reopened, check));
  assert.throws(() => retry(reopened));
  const delivered = apply(reopened, deliver);
  assert.deepEqual(pending.receipts, []);
  assert.deepEqual(delivered.receipts, replies.slice(0, 2));
  assert.deepEqual(
    delivered.attempts[0].rows.map((r) => r.result),
    ["connected", "busy", "unknown"],
  );
  assert.throws(() => apply(delivered, deliver));
  assert.throws(() => connect(delivered, [cinder]));
  assert.throws(() => apply(delivered, { ...check, request: replies[0].id }));
});

test("one refusal can be retried once, only after release and resolution of the original attempt", () => {
  for (const state of [mixed, released, apply(mixed, check)]) assert.throws(() => retry(state));
  for (const invalid of [[], [delta], [beacon, beacon], [beacon, atlas], [beacon, cinder]])
    assert.throws(() => retry(settled, invalid));
  assert.throws(() => connect(settled, [beacon]));
  assert.throws(() => connect(settled, [beacon], "Attempt 2"));
  assert.deepEqual(
    settled.attempts[0].rows.map((r) => canRetry(settled, settled.attempts[0], r)),
    [false, true, false],
  );
  const child = restore(retry(settled));
  assert.equal(child.attempts[1].parent, "Attempt 1");
  assert.deepEqual(child.attempts[0], settled.attempts[0]);
  assert.equal(child.receipts.length, 3);
  const retryRequest = child.attempts[1].rows[0].request;
  assert.equal(retryRequest.device, beacon.device);
  assert.notEqual(replies[1].id, retryRequest.id);
  assert.throws(() => retry(child));
  const final = restore(
    apply(child, {
      ...deliver,
      attempt: "Attempt 2",
      receipts: [{ ...retryRequest, result: "connected" }],
    }),
  );
  assert.equal(final.attempts[1].rows[0].result, "connected");
  assert.throws(() => retry(final));
});

test("a conflicting or changed device blocks initial execution, reconciliation and retry", () => {
  for (const value of ["duplicate", "replacement"]) {
    const inventory = { kind: "inventory", value };
    assert.throws(() => connect(apply(initial(), inventory), [cinder]));
    const blocked = restore(apply(released, inventory));
    assert.throws(() => apply(blocked, check));
    assert.throws(() => retry(apply(settled, inventory)));
    const repaired = apply(blocked, { kind: "inventory", value: "original" });
    assert.deepEqual(apply(repaired, check).receipts, replies);
  }
  assert.throws(() => connect(initial(), [{ ...atlas, volume: delta.volume }]));
});

test("a receipt has to match the request, identity, operation and outcome", () => {
  for (const different of [
    { id: "other" },
    { device: delta.device },
    { volume: delta.volume },
    { operation: "write" },
    { result: "maybe" },
  ]) {
    assert.equal(
      matches(pending.attempts[0].rows[2].request, { ...replies[2], ...different }),
      false,
    );
  }
  const rejected = restore(
    apply(apply(released, { kind: "receipt", unrelated: true }), {
      ...check,
      receipts: [{ ...replies[2], id: "unrelated" }],
    }),
  );
  assert.equal(rejected.attempts[0].rows[2].rejected, true);
  assert.equal(rejected.attempts[0].rows[2].result, "unknown");
  assert.throws(() => retry(rejected));
  const corrected = apply(apply(rejected, { kind: "receipt", unrelated: false }), check);
  assert.equal(corrected.attempts[0].rows[2].result, "reconciled");
  assert.deepEqual(corrected.receipts, replies);
  assert.throws(() => apply(corrected, check));
});

test("unreadable history is never mistaken for a fresh simulation", () => {
  assert.equal(restore(undefined).revision, 0);
  for (const invalid of [
    null,
    {},
    { ...mixed, inventory: "other" },
    { ...mixed, receipts: [] },
    { ...mixed, attempts: [] },
    { ...mixed, revision: 0 },
  ])
    assert.throws(() => restore(invalid));
  const corrupt = structuredClone(mixed);
  corrupt.receipts[1].result = "connected";
  assert.throws(() => restore(corrupt));
  const cleared = restore(apply(mixed, { kind: "reset" }));
  assert.equal(cleared.revision, mixed.revision + 1);
  assert.notEqual(cleared.run, mixed.run);
  assert.notEqual(connect(cleared, [atlas]).attempts[0].rows[0].request.id, replies[0].id);
});

test("browser-only history can be inspected without claiming connector evidence", () => {
  const legacy = structuredClone(pending);
  delete legacy.run;
  legacy.receipts = replies;
  const archive = restore(legacy);
  assert.equal(archive.run, undefined);
  assert.throws(() => apply(archive, deliver));
  assert.throws(() => connect(archive, [delta]));
  const fresh = apply(archive, { kind: "reset" });
  assert.ok(fresh.run);
  assert.deepEqual(fresh.receipts, []);
  assert.equal(archive.attempts.length, 1);
});
