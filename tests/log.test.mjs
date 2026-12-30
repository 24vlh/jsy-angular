import assert from "node:assert/strict";
import test from "node:test";
import { logFile, momentsIn } from "../projects/jsy-angular/src/operations/log-file.ts";
import {
  allLines,
  appendLines,
  LogLines,
  logReview,
  logRows,
  matchLines,
  readLog,
} from "../projects/jsy-angular/src/operations/log-state.ts";
import { newestRows, readRows, SPARE_ROWS } from "../projects/jsy-angular/src/row-range.ts";

const line = (number, more) => ({
  time: `11:00:0${number % 10}`,
  source: number % 2 ? "Copy" : "Check",
  message: `Line ${number}`,
  ...more,
});
const lines = (from, count) => Array.from({ length: count }, (_, i) => line(from + i));
const start = { streamId: "a", total: 0, entries: new LogLines() };
const messages = (entries) => entries.map(({ message }) => message);

test("a log keeps the newest lines and an older view of it never changes", () => {
  const first = appendLines(start, lines(1, 3), 4);
  const second = appendLines(first, lines(4, 3), 4);
  assert.equal(second.total, 6);
  assert.deepEqual(messages(second.entries.slice()), ["Line 3", "Line 4", "Line 5", "Line 6"]);
  assert.deepEqual(messages(first.entries.slice()), ["Line 1", "Line 2", "Line 3"]);
  assert.equal(second.entries.at(-1).message, "Line 6");
  assert.equal(second.entries.at(4), undefined);
  assert.equal(second.entries.at(-5), undefined);
  const flood = appendLines(second, lines(7, 10), 4);
  assert.equal(flood.total, 16);
  assert.deepEqual(messages(flood.entries.slice(-2)), ["Line 15", "Line 16"]);
  assert.equal(flood.entries.length, 4);
});

test("a wrong total or a plain array still shows every line", () => {
  const entries = lines(1, 3);
  assert.deepEqual(readLog(entries), { streamId: "", total: 3, entries });
  for (const total of [-1, 0, 2, 4.5, Infinity, NaN])
    assert.equal(readLog({ streamId: "a", total, entries }).total, 3);
  const log = { streamId: "a", total: 9, entries };
  assert.equal(readLog(log), log);
  assert.deepEqual(
    logRows(log, allLines(log), 1, 9).map((row) => row.sequence),
    [8, 9],
  );
});

test("a filter asks once about each line and forgets the lines that are gone", () => {
  let asked = 0;
  const copies = ({ source }) => {
    asked += 1;
    return source === "Copy";
  };
  let log = appendLines(start, lines(1, 6), 6);
  let view = matchLines(log, copies);
  assert.deepEqual(
    logRows(log, view, 0, view.length).map((row) => row.sequence),
    [1, 3, 5],
  );
  assert.equal(asked, 6);
  const older = view;
  log = appendLines(log, lines(7, 3), 6);
  view = matchLines(log, copies, view);
  assert.equal(asked, 9);
  assert.deepEqual(
    logRows(log, view, 0, view.length).map((row) => row.sequence),
    [5, 7, 9],
  );
  assert.equal(older.length, 3, "the held view stays as it was");
  assert.equal(older.number(2), 5);
  assert.equal(view.find(6), 1);
  assert.equal(view.find(10), 3);
  matchLines({ ...log, streamId: "b" }, copies, view);
  assert.equal(asked, 15, "another stream starts from the beginning");
});

test("going back from a held view to the newest lines gives a complete filter", () => {
  const all = () => true;
  const held = appendLines(start, lines(1, 3), 9);
  const heldView = matchLines(held, all);
  const latest = appendLines(held, lines(4, 3), 9);
  const shown = matchLines(latest, all, matchLines(held, all, heldView));
  assert.equal(shown.length, 6);
  const again = matchLines(latest, all, matchLines(held, all, shown));
  assert.deepEqual([again.length, again.number(5)], [6, 6]);
});

test("a review keeps the order of the log and the ticked lines that a filter hides", () => {
  const log = readLog({ streamId: "a", total: 9, entries: lines(5, 5) });
  const copies = matchLines(log, ({ source }) => source === "Copy");
  const { entries, hidden } = logReview(log, copies, new Set([9, 6, 2, 40]));
  assert.deepEqual(
    entries.map(({ sequence }) => sequence),
    [6, 9],
  );
  assert.equal(hidden, 1);
  assert.equal(entries[0].message, "Line 6");
  assert.deepEqual(logReview(log, copies, new Set()), { entries: [], hidden: 0 });
});

test("the drawn rows end with the newest and move only when the spare ones run out", () => {
  assert.equal(newestRows(12, 10), 0);
  assert.equal(newestRows(1000, 10), 990 - SPARE_ROWS);
  const count = 1000;
  const first = newestRows(count, 10);
  assert.equal(readRows(first, count, 980, 10), Math.min(first, count - 10 - 2 * SPARE_ROWS));
  assert.equal(readRows(500, count, 530, 10), 500);
  assert.equal(readRows(500, count, 505, 10), 505 - SPARE_ROWS);
  assert.equal(readRows(500, count, 555, 10), 555 - SPARE_ROWS);
  assert.equal(readRows(500, count, 0, 10), 0);
  assert.equal(readRows(0, count, 2, 10), 0);
  assert.equal(readRows(500, count, 999, 10), count - 10 - 2 * SPARE_ROWS);
  assert.equal(readRows(0, 5, 4, 10), 0);
});

test("50 batches a second stay cheap with 100,000 lines and a filter", () => {
  const capacity = 100_000;
  const copies = ({ source }) => source === "Copy";
  let log = appendLines(start, lines(1, capacity), capacity);
  let view = matchLines(log, copies);
  let drawn = 0;
  const begin = performance.now();
  for (let batch = 0; batch < 500; batch += 1) {
    log = appendLines(log, lines(log.total + 1, 20), capacity);
    view = matchLines(log, copies, view);
    drawn += logRows(log, view, newestRows(view.length, 20), view.length).length;
  }
  const spent = performance.now() - begin;
  assert.equal(log.entries.length, capacity);
  assert.equal(log.total, capacity + 10_000);
  assert.equal(view.length, capacity / 2);
  assert.equal(drawn, 500 * 50);
  // Ten seconds of a busy log. A slow computer still needs far less than one of them.
  assert.ok(spent < 1000, `${spent} ms`);
});

test("a moment is written as its zone shows it, also when the clock changes", () => {
  const write = momentsIn("Europe/Helsinki");
  const change = Date.UTC(2027, 2, 28, 1);
  assert.equal(write(change - 1), "2027-03-28T02:59:59.999+02:00");
  assert.equal(write(change), "2027-03-28T04:00:00.000+03:00");
  assert.equal(
    momentsIn("America/St_Johns")(Date.UTC(2027, 0, 1)),
    "2026-12-31T20:30:00.000-03:30",
  );
  assert.equal(momentsIn("UTC")(0), "1970-01-01T00:00:00.000+00:00");
});

test("a file of a log says what it holds and what is no longer there", () => {
  const about = (input) => JSON.stringify(input);
  const at = Date.UTC(2027, 2, 28, 0, 59, 59, 500);
  const file = logFile({
    name: "Harbour",
    lines: [
      { time: "02:59", source: "Copy", message: "One\r\nand more", moment: at },
      { time: "04:00", source: "Check", message: "Two", moment: at + 1000 },
    ],
    kept: 5,
    expired: 7,
    timeZone: "Europe/Helsinki",
    about,
  });
  assert.equal(file.name, "Harbour_2027-03-28_02-59-59_2027-03-28_04-00-00.txt");
  const [head, ...rows] = file.content.split("\n");
  assert.deepEqual(JSON.parse(head.slice(2)), {
    name: "Harbour",
    from: "2027-03-28T02:59:59.500+02:00",
    to: "2027-03-28T04:00:00.500+03:00",
    timeZone: "Europe/Helsinki",
    lines: 2,
    kept: 5,
    expired: 7,
  });
  assert.deepEqual(rows, [
    "2027-03-28T02:59:59.500+02:00\tCopy\tOne",
    "\t\tand more",
    "2027-03-28T04:00:00.500+03:00\tCheck\tTwo",
    "",
  ]);
});

test("a file of a log invents no moment and no time zone", () => {
  const known = [];
  const { name, content } = logFile({
    name: "Steps",
    lines: [{ time: "Step 1", source: "Setup", message: "Ready" }],
    kept: 1,
    expired: 0,
    timeZone: undefined,
    about: (about) => {
      known.push(about);
      return "Steps\nall of it";
    },
  });
  assert.equal(name, "Steps.txt");
  assert.equal(known[0].timeZone, undefined);
  assert.equal(content, "# Steps\n# all of it\nStep 1\tSetup\tReady\n");
});
