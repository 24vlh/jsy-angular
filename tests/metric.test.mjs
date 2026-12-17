import assert from "node:assert/strict";
import test from "node:test";
import {
  checkMetric,
  metricRequest,
  sameMetric,
} from "../projects/jsy-angular/src/operations/metric-state.ts";

const reading = Object.freeze({
  value: 0,
  unit: "ms",
  observedAt: "10:30",
  time: "10:30",
  age: "Just now",
});
const current = Object.freeze({
  sourceId: "in",
  source: "Input",
  label: "Delay",
  availability: "current",
  status: "Current",
  reading,
});
const missing = Object.freeze({
  ...current,
  availability: "missing",
  reading: null,
  status: "No data",
  reason: "Waiting for a sample.",
});

test("zero and a missing observation emit different request identities", () => {
  assert.equal(checkMetric(current), current);
  assert.deepEqual(metricRequest(current), { sourceId: "in", observedAt: "10:30" });
  assert.deepEqual(metricRequest(checkMetric(missing)), { sourceId: "in", observedAt: null });
  const stale = { ...current, availability: "stale", status: "Last known", reason: "No reply" };
  assert.equal(checkMetric(stale).reading, reading);
  assert.deepEqual(metricRequest(stale), metricRequest(current));
  for (const value of [-1, 0, "0.00", "1,5"])
    assert.equal(checkMetric({ ...current, reading: { ...reading, value } }).reading.value, value);
});

test("invalid or unexplained readings cannot be mistaken for measurements", () => {
  for (const item of [
    { ...current, sourceId: " " },
    { ...current, status: "" },
    { ...current, availability: "typo" },
    { ...current, availability: "stale" },
    { ...current, reading: null },
    { ...missing, reading },
    { ...missing, reason: " " },
    { ...missing, refresh: { label: "Refresh", pending: "", busy: false } },
    { ...current, finding: { label: "Inspect", id: "" } },
  ])
    assert.throws(() => checkMetric(item));
  for (const sample of [
    { value: NaN },
    { value: Infinity },
    { value: " " },
    { value: null },
    { time: "" },
    { age: "" },
    { observedAt: "" },
  ])
    assert.throws(() => checkMetric({ ...current, reading: { ...reading, ...sample } }));
});

test("announce new observations and availability changes but keep age ticks quiet", () => {
  assert.ok(sameMetric(current, { ...current, reading: { ...reading, age: "1 min ago" } }));
  for (const change of [
    { sourceId: "out" },
    { label: "Input delay" },
    { status: "Delayed" },
    { reading: { ...reading, unit: "s" } },
    { reading: { ...reading, value: 1 } },
    { reading: { ...reading, observedAt: "10:31" } },
    { availability: "stale", reason: "No reply" },
    { refresh: { label: "Refresh", pending: "Waiting", busy: true } },
  ])
    assert.ok(!sameMetric(current, { ...current, ...change }));
  assert.ok(!sameMetric(current, missing));
});
