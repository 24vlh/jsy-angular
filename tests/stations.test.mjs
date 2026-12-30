import assert from "node:assert/strict";
import test from "node:test";
import {
  loadStations,
  search,
} from "../projects/docs/src/examples/records/station-table.service.ts";

const start = { term: "", sort: { field: "station", direction: "ascending" }, page: 1 };

test("a page of stations keeps the query that it answers", () => {
  const first = search(start);
  assert.equal(first.total, 11);
  assert.deepEqual(
    first.rows.map((row) => row.station),
    ["Beacon Bay", "Breakwater", "Cedar Bay", "East Pier"],
  );
  const sort = { field: "reports", direction: "descending" };
  const piers = search({ term: "pier", sort, page: 2 });
  assert.equal(piers.total, 5);
  assert.deepEqual(
    piers.rows.map((row) => row.station),
    ["North Pier"],
  );
  assert.deepEqual(piers.sort, sort);
  assert.deepEqual(search({ ...start, term: "lake" }).rows, []);
});

test("a request ends when nobody waits for it, and a failure is an error", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const stopped = new AbortController();
  const old = assert.rejects(loadStations(start, "normal", stopped.signal), { name: "AbortError" });
  stopped.abort();
  t.mock.timers.tick(500);
  await old;
  const { signal } = new AbortController();
  const failed = assert.rejects(loadStations(start, "fail", signal), /did not answer/);
  t.mock.timers.tick(500);
  await failed;
});
