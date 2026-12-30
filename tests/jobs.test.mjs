import assert from "node:assert/strict";
import test from "node:test";
import {
  jobAmount,
  jobClock,
  jobLines,
  jobPercent,
  jobRetry,
  jobShort,
  jobStop,
  jobTime,
  Pace,
} from "../projects/jsy-angular/src/operations/job-state.ts";

const words = {
  waiting: "Waiting",
  running: "In progress",
  noAnswer: "No answer yet",
  stopping: "Stopping",
  done: "Done",
  stopped: "Stopped",
  failed: "Failed",
  notReached: "Not reached",
  of: (done, total) => `${done} of ${total}`,
  left: (time) => `about ${time} left`,
  soon: "a few seconds left",
  retry: "Try again",
  restart: "Start again",
  continue: "Continue",
};
const job = (changes) => ({
  id: "1",
  title: "Install Home Assistant",
  state: "running",
  ...changes,
});
const lines = (changes) => jobLines(job(changes), words, "en");
/** Feeds a pace with one report each second. */
const paced = (seconds, speed, { total = 1000, since = 0, from = 0 } = {}) => {
  const pace = new Pace();
  for (let second = 0; second <= seconds; second++)
    pace.look(from + second * speed, total, 5000 + second * 1000, second ? 0 : since);
  return pace.left;
};

test("the percent is whole, stays in its bounds and reaches 100 only at the end", () => {
  assert.equal(jobPercent({ done: 62.9, total: 100 }), 62);
  assert.equal(jobPercent({ done: 999, total: 1000 }), 99);
  assert.equal(jobPercent({ done: 1000, total: 1000 }), 100);
  assert.equal(jobPercent({ done: 5, total: 4 }), 100);
  assert.equal(jobPercent({ done: -1, total: 4 }), 0);
  for (const unknown of [{ done: 5 }, { done: 5, total: 0 }, { done: Number.NaN, total: 9 }])
    assert.equal(jobPercent(unknown), null);
});

test("an amount has both numbers in the same unit", () => {
  const say = (amount, locale = "en") => jobAmount(amount, words, locale);
  assert.equal(
    say({ done: 26_800_000_000, total: 42_100_000_000, unit: "byte" }),
    "26.8 of 42.1\u00a0GB",
  );
  assert.equal(say({ done: 400_000, total: 42_100_000, unit: "byte" }), "0.4 of 42.1\u00a0MB");
  assert.equal(say({ done: 5_000_000, unit: "byte" }), "5.0\u00a0MB");
  assert.equal(say({ done: 12, total: 1040 }), "12 of 1,040");
  assert.equal(say({ done: 12, total: 40, text: "12 of 40 files" }), "12 of 40 files");
  assert.equal(say({ done: 45, total: 100, unit: "percent" }), "45%");
  assert.equal(
    say({ done: 1_500_000, total: 2_500_000, unit: "byte" }, "ro"),
    "1,5 of 2,5\u00a0MB",
  );
});

test("times are said in the largest sensible unit", () => {
  assert.equal(jobTime(1, "en"), "1\u00a0second");
  assert.equal(jobTime(59.6, "en"), "1\u00a0minute");
  assert.equal(jobTime(4800, "en"), "1\u00a0hour 20\u00a0minutes");
  assert.equal(jobTime(3599, "en"), "1\u00a0hour");
  assert.equal(jobClock(125.9), "2:05");
  assert.equal(jobClock(3725), "1:02:05");
});

test("only the present step has the bar, the amount and what happens now", () => {
  const steps = [
    { title: "Check the space", state: "complete", seconds: 12 },
    { title: "Download", state: "running" },
    { title: "Start", state: "waiting" },
  ];
  const found = lines({
    steps,
    amount: { done: 62, total: 100, unit: "percent" },
    left: 180,
    now: "home-assistant",
  });
  assert.deepEqual(
    found.map(({ tone, percent, current }) => [tone, percent, current]),
    [
      ["positive", null, false],
      ["running", 62, true],
      ["waiting", null, false],
    ],
  );
  assert.deepEqual(found[0].texts, ["12\u00a0seconds"]);
  assert.deepEqual(found[1].texts, ["62% · about 3\u00a0minutes left", "home-assistant"]);
});

test("a job that ended says what it never came to, and its reason only once", () => {
  const steps = [
    { title: "Download", state: "failed", message: "The card is full." },
    { title: "Start", state: "waiting" },
  ];
  const ended = lines({ state: "failed", steps, result: "The card is full." });
  assert.deepEqual(
    ended.map(({ tone, word, texts }) => [tone, word, texts]),
    [
      ["negative", "Failed", []],
      ["none", "Not reached", []],
    ],
  );
  assert.deepEqual(lines({ state: "failed", steps })[0].texts, ["The card is full."]);
  assert.deepEqual(lines({ state: "done" }), []);
  assert.equal(lines({ state: "waiting" })[0].tone, "waiting");
});

test("a row says one line, and the time only while it runs", () => {
  const steps = [{ title: "Download", state: "running" }];
  const amount = { done: 1, total: 4 };
  const short = (changes) => jobShort(job({ steps, amount, left: 8, ...changes }), words, "en");
  assert.deepEqual(short(), { text: "Download, 25%", percent: 25, detail: "a few seconds left" });
  assert.deepEqual(short({ state: "no-answer" }).text, "No answer yet");
  assert.equal(short({ state: "stopping" }).detail, "");
});

test("a second attempt is offered where it is safe", () => {
  const say = (changes) => jobRetry(job(changes), words);
  assert.equal(say({ state: "failed" }), "Try again");
  assert.equal(say({ state: "stopped" }), "Start again");
  assert.equal(say({ state: "unfinished" }), "Continue");
  for (const state of ["done", "unknown", "running"]) assert.equal(say({ state }), null);
  assert.equal(say({ state: "failed", retryWords: null }), null);
  assert.equal(say({ state: "unknown", retryWords: "Look again" }), "Look again");
});

test("the stop button is there while there is something to stop", () => {
  const say = (changes) => jobStop(job(changes), { ...words, takeBack: "Don't start" });
  assert.equal(say({ stopWords: "Stop downloading" }), "Stop downloading");
  assert.equal(say({ state: "no-answer", stopWords: "Stop downloading" }), "Stop downloading");
  assert.equal(say({}), "");
  assert.equal(say({ state: "waiting" }), "Don't start");
  assert.equal(say({ state: "done", stopWords: "Stop downloading" }), "");
});

test("the time left waits for five seconds, is rounded and stays calm", () => {
  assert.equal(paced(4, 10), undefined);
  // 1000 at 10 a second: after 10 seconds 90 are left, said as two minutes.
  assert.equal(paced(10, 10), 120);
  assert.equal(paced(95, 10), 10);
  assert.equal(paced(30, 0), undefined);
  assert.equal(paced(10, 0.001), undefined);
  // It gets longer only after ten reports that say so.
  const pace = new Pace();
  for (let second = 0; second <= 20; second++) pace.look(second * 10, 1000, second * 1000);
  const before = pace.left;
  pace.look(200, 1000, 21_000);
  assert.equal(pace.left, before);
});

test("a page that opens in the middle knows the time left at once", () => {
  // 300 of 1000 after 60 seconds, so 140 more.
  const pace = new Pace();
  pace.look(300, 1000, 500_000, 60);
  assert.equal(pace.left, 120);
  // A step that starts again forgets the earlier one.
  pace.look(0, 1000, 501_000);
  assert.equal(pace.left, undefined);
});
