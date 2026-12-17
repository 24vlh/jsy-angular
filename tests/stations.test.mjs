import assert from "node:assert/strict";
import test from "node:test";
import { StationResults } from "../projects/docs/src/examples/records/station-table.service.ts";

test("superseded searches cannot replace a newer sort, page, or count", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const source = new StationResults();
  source.chooseReply("slow");
  source.search("Bay");
  const early = source.state.request;
  source.search("Pier");
  source.cancel(early);
  t.mock.timers.tick(500);
  source.sort("reports");
  source.sort("reports");
  t.mock.timers.tick(500);
  source.page(2);
  t.mock.timers.tick(500);
  const accepted = source.displayed;
  assert.equal(accepted.snapshot.summary, "“Pier” · 5–5 of 5");
  assert.deepEqual(
    accepted.rows.map((row) => row.station),
    ["North Pier"],
  );
  assert.deepEqual(accepted.snapshot.sort, { field: "reports", direction: "descending" });
  t.mock.timers.tick(6000);
  assert.equal(source.displayed, accepted);
  source.page(3);
  source.sort("unknown");
  assert.equal(source.state.kind, "ready");
});

test("cancel and retry require the original request and leave accepted data intact", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const source = new StationResults();
  const first = source.displayed;
  source.chooseReply("fail");
  source.page(2);
  const page = source.state.request;
  t.mock.timers.tick(500);
  assert.equal(source.state.kind, "failed");
  assert.equal(source.displayed, first);
  source.retry({ ...page });
  assert.equal(source.state.kind, "failed");
  source.retry(page);
  const retry = source.state.request;
  assert.notEqual(retry.id, page.id);
  source.edit("Pier");
  source.cancel(retry);
  assert.equal(source.term, "Pier");
  source.retry(page);
  t.mock.timers.tick(500);
  assert.equal(source.displayed, first);
  assert.equal(source.state.kind, "ready");
  source.search("Pier");
  source.dispose();
  t.mock.timers.tick(6500);
  assert.equal(source.displayed, first);
});
