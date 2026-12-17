import assert from "node:assert/strict";
import test from "node:test";
import { logReview, readLog } from "../projects/jsy-angular/src/operations/log-state.ts";

const entries = Object.freeze(
  [1, 4, 9].map((sequence) =>
    Object.freeze({
      sequence,
      time: "11:00:00",
      source: "Copy",
      message: "Received",
    }),
  ),
);
const log = Object.freeze({ streamId: "a", total: 5, entries });

test("a retained suffix may skip sequence numbers and repeat times and messages", () => {
  assert.equal(readLog(log), log);
  assert.deepEqual(readLog({ ...log, total: 0, entries: [] }).entries, []);
  for (const total of [-1, 0, 2, 4.5, Infinity]) assert.throws(() => readLog({ ...log, total }));
  assert.throws(() => readLog({ ...log, streamId: "" }));
});

test("duplicate, reversed and unsafe sequence IDs cannot be displayed as distinct lines", () => {
  for (const sequence of [1, 0, -1, 1.1, Number.MAX_SAFE_INTEGER + 1, NaN]) {
    assert.throws(
      () => readLog({ ...log, entries: [entries[0], { ...entries[1], sequence }] }),
      /sequence/,
    );
  }
});

test("review keeps source order, includes filtered lines and excludes unknown IDs", () => {
  const keys = new Set([9, 1, 7]);
  const result = logReview(log, keys, [entries[1], entries[2]]);
  assert.deepEqual(result, { entries: [entries[0], entries[2]], hidden: 1 });
  assert.equal(logReview(log, keys, []).hidden, 2);
  assert.deepEqual(logReview(log, new Set(), entries), { entries: [], hidden: 0 });
  assert.deepEqual([...keys], [9, 1, 7]);
});
