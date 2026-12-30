import assert from "node:assert/strict";
import test from "node:test";
import {
  duration,
  transferSpeed,
  UploadRun,
  uploadSummary,
} from "../projects/jsy-angular/src/forms/upload-state.ts";

const file = (name, size = 1000, type = "image/png") => ({ name, size, type });
const settle = () => new Promise((done) => setImmediate(done));

/** A run with a server that answers when the test says so. */
function start(options = {}) {
  const requests = new Map();
  const seen = { items: [], requests };
  const run = new UploadRun({
    parallel: 2,
    rules: {},
    explain: (error) => error.message ?? null,
    changed: (items) => {
      seen.items = items;
    },
    send: (sent, context) =>
      new Promise((done, fail) => requests.set(sent.name, { ...context, done, fail })),
    ...options,
  });
  seen.states = () => seen.items.map(({ state }) => state).join(" ");
  return { run, seen, requests };
}

test("two files travel at a time and the next one follows", async () => {
  const { run, seen, requests } = start();
  run.add([file("a"), file("b"), file("c")]);
  assert.equal(seen.states(), "sending sending waiting");
  requests.get("a").done({ id: 7 });
  await settle();
  assert.equal(seen.states(), "done sending sending");
  assert.deepEqual(seen.items[0].result, { id: 7 });
  requests.get("b").fail(new Error("The disk is full."));
  await settle();
  assert.equal(seen.items[1].reason, "The disk is full.");
  assert.equal(uploadSummary(seen.items).troubled, 1);
  run.cancelAll();
});

test("people count every file that stands there, and one press sends all that broke", async () => {
  const { run, seen, requests } = start({ parallel: 3 });
  run.add([file("a"), file("b"), file("c"), { name: "empty", size: 0, type: "" }]);
  run.cancel(3);
  requests.get("a").fail(new TypeError("Failed to fetch"));
  requests.get("b").fail(new TypeError("Failed to fetch"));
  await settle();
  assert.equal(seen.states(), "failed failed cancelled refused");
  const { done, wanted, troubled, failed } = uploadSummary(seen.items);
  assert.deepEqual([done, wanted, troubled, failed], [0, 3, 3, 2]);
  run.retryAll();
  assert.equal(seen.states(), "sending sending cancelled refused");
  run.cancelAll();
});

test("a cancelled file ends its request and a late answer changes nothing", async () => {
  const { run, seen, requests } = start({ parallel: 1 });
  run.add([file("a"), file("b")]);
  const first = requests.get("a");
  run.cancel(1);
  assert.equal(first.signal.aborted, true);
  assert.equal(seen.states(), "cancelled sending");
  first.done("late");
  await settle();
  assert.equal(seen.states(), "cancelled sending");
  run.retry(1);
  assert.equal(seen.states(), "waiting sending");
  requests.get("b").done();
  await settle();
  assert.equal(seen.states(), "sending done");
  run.remove(1);
  assert.equal(seen.states(), "done");
  run.clear();
  assert.deepEqual(seen.items, []);
});

test("cancelling all starts nothing new", () => {
  const { run, seen, requests } = start();
  run.add([file("a"), file("b"), file("c"), file("d")]);
  run.cancelAll();
  assert.equal(seen.states(), "cancelled cancelled cancelled cancelled");
  assert.deepEqual([...requests.keys()], ["a", "b"]);
  // Also when the first one of the list waits for a second try.
  run.retry(3);
  run.retry(4);
  run.retry(1);
  requests.clear();
  run.cancelAll();
  assert.equal(seen.states(), "cancelled cancelled cancelled cancelled");
  assert.deepEqual([...requests.keys()], []);
});

test("a file that breaks a rule never travels", () => {
  const rules = {
    accept: "image/*",
    maxSize: 5000,
    maxFiles: 2,
    check: ({ name }) => (name === "odd" ? "Choose another name" : null),
  };
  const { run, seen } = start({ rules });
  run.add([file("text", 10, "text/plain"), file("big", 6000), file("none", 0), file("odd")]);
  run.add([file("a"), file("b"), file("c")]);
  assert.deepEqual(
    seen.items.map(({ state, issue, reason }) => (state === "refused" ? (issue ?? reason) : state)),
    ["type", "size", "empty", "Choose another name", "sending", "sending", "count"],
  );
  run.cancelAll();
});

test("progress, speed and the rest follow the measures", (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"] });
  const { run, seen, requests } = start();
  run.add([file("a", 10_000)]);
  // The form around the file makes the request larger than the file.
  requests.get("a").progress(1100, 11_000);
  t.mock.timers.tick(500);
  assert.equal(seen.items[0].sent, 1000);
  assert.equal(seen.items[0].speed, 2000);
  const summary = uploadSummary(seen.items);
  assert.equal(summary.percent, 10);
  assert.equal(summary.seconds, 4.5);
  requests.get("a").progress(99_999, 11_000);
  t.mock.timers.tick(500);
  assert.equal(seen.items[0].sent, 10_000);
  // Nothing moves any more, so the speed falls.
  const { speed } = seen.items[0];
  for (let look = 0; look < 4; look += 1) t.mock.timers.tick(500);
  assert.ok(seen.items[0].speed < speed / 2);
  run.cancelAll();
});

test("all files together never end before the slowest of them", (t) => {
  t.mock.timers.enable({ apis: ["setInterval", "Date"] });
  const { run, seen, requests } = start();
  run.add([file("slow", 10_000), file("fast", 10_000)]);
  requests.get("slow").progress(1000, 10_000);
  requests.get("fast").progress(9000, 10_000);
  t.mock.timers.tick(500);
  assert.deepEqual(
    seen.items.map(({ speed }) => speed),
    [2000, 18_000],
  );
  // Both speeds together would promise half a second, beside a line that says 4.5.
  assert.equal(uploadSummary(seen.items).seconds, 4.5);
  run.cancelAll();
});

test("speed and time in the language of the reader", () => {
  assert.equal(transferSpeed(5_800_000, "en"), "5.8\u00a0MB/s");
  assert.equal(transferSpeed(900, "en"), "900\u00a0byte/s");
  assert.equal(duration(11.2, "en"), "12\u00a0seconds");
  assert.equal(duration(0.2, "en"), "1\u00a0second");
  assert.equal(duration(130, "de"), "3\u00a0Minuten");
  assert.equal(duration(8000, "en"), "3\u00a0hours");
});
