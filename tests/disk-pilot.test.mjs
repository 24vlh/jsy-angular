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
const deliver = { kind: "deliver", attempt: "Attempt 1" };
const mixed = apply(pending, deliver);
const check = { kind: "check", attempt: "Attempt 1", request: pending.receipts[2].id };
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
  assert.deepEqual(delivered.receipts, pending.receipts);
  assert.deepEqual(
    delivered.attempts[0].rows.map((r) => r.result),
    ["connected", "busy", "unknown"],
  );
  assert.throws(() => apply(delivered, deliver));
  assert.throws(() => connect(delivered, [cinder]));
  assert.throws(() => apply(delivered, { ...check, request: pending.receipts[0].id }));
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
  assert.equal(child.receipts.length, 4);
  assert.equal(child.receipts[3].device, beacon.device);
  assert.notEqual(child.receipts[1].id, child.receipts[3].id);
  assert.throws(() => retry(child));
  const final = restore(apply(child, { ...deliver, attempt: "Attempt 2" }));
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
    assert.deepEqual(apply(repaired, check).receipts, mixed.receipts);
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
      matches(pending.attempts[0].rows[2].request, { ...pending.receipts[2], ...different }),
      false,
    );
  }
  const rejected = restore(apply(apply(released, { kind: "receipt", unrelated: true }), check));
  assert.equal(rejected.attempts[0].rows[2].rejected, true);
  assert.equal(rejected.attempts[0].rows[2].result, "unknown");
  assert.throws(() => retry(rejected));
  const corrected = apply(apply(rejected, { kind: "receipt", unrelated: false }), check);
  assert.equal(corrected.attempts[0].rows[2].result, "reconciled");
  assert.deepEqual(corrected.receipts, pending.receipts);
  assert.throws(() => apply(corrected, check));
});

test("unreadable history is never mistaken for a fresh simulation", () => {
  assert.deepEqual(restore(undefined), initial());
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
  assert.deepEqual(cleared, initial(mixed.revision + 1));
  assert.notEqual(connect(cleared, [atlas]).receipts[0].id, pending.receipts[0].id);
});
