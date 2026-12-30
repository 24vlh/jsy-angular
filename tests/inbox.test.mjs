import assert from "node:assert/strict";
import test from "node:test";
import { entriesByDay } from "../projects/jsy-angular/src/by-day.ts";
import {
  commentActions,
  isLong,
  readableComments,
} from "../projects/jsy-angular/src/people/comment-state.ts";
import {
  arrivals,
  shortCount,
  unreadShown,
} from "../projects/jsy-angular/src/people/inbox-state.ts";

const now = Date.parse("2026-12-24T12:00:00Z");
const entry = (id, time, unread = false) => ({ id, time, unread });

test("entries stand under their day, newest first", () => {
  const days = entriesByDay(
    [
      entry("c", "2026-12-22T09:00:00Z"),
      entry("a", "2026-12-24T08:00:00Z"),
      entry("b", "2026-12-23T23:10:00Z"),
      entry("d", "2025-12-22T09:00:00Z"),
      entry("e", "2026-12-24T10:00:00Z"),
      entry("broken", "yesterday or so"),
    ],
    now,
    "en-GB",
    "UTC",
  );
  assert.deepEqual(
    days.map((day) => [day.label.replace(",", ""), day.entries.map(({ id }) => id).join("")]),
    [
      ["Today", "ea"],
      ["Yesterday", "b"],
      ["Tuesday 22\u00a0December", "c"],
      ["Monday 22\u00a0December\u00a02025", "d"],
    ],
  );
});

test("the day depends on the zone of the reader", () => {
  const list = [entry("late", "2026-12-23T23:10:00Z")];
  assert.equal(entriesByDay(list, now, "en", "UTC")[0].label, "Yesterday");
  assert.equal(entriesByDay(list, now, "en", "Europe/Helsinki")[0].label, "Today");
  assert.equal(entriesByDay(list, now, "de", "UTC")[0].label, "Gestern");
  // A server knows no "today".
  assert.match(entriesByDay(list, null, "en", "UTC")[0].label, /December\u00a023,\u00a02026/);
});

test("yesterday stays yesterday when the clocks change", () => {
  const after = Date.parse("2026-03-29T06:00:00Z");
  const [day] = entriesByDay([entry("a", "2026-03-28T20:00:00Z")], after, "en", "Europe/Berlin");
  assert.equal(day.label, "Yesterday");
});

test("an entry that is read stays in the filtered list", () => {
  const first = unreadShown([entry("a", now, true), entry("b", now)], new Set());
  assert.deepEqual([...first], ["a"]);
  const second = unreadShown([entry("a", now), entry("b", now), entry("c", now, true)], first);
  assert.deepEqual([...second], ["a", "c"]);
});

test("only what came in later is news", () => {
  const before = [entry("a", now)];
  const later = [entry("new", now + 5, true), ...before, entry("old", now - 5, true)];
  assert.deepEqual(
    arrivals(before, later).map(({ id }) => id),
    ["new"],
  );
  assert.equal(arrivals([], [entry("first", now, true)]).length, 1);
  assert.equal(shortCount(99), "99");
  assert.equal(shortCount(100), "99+");
});

test("a comment offers what its state and its writer allow", () => {
  const names = (facts, offered = null) => [...commentActions(facts, offered)];
  assert.deepEqual(names({}), ["reply", "helpful", "hide", "report"]);
  assert.deepEqual(names({ own: true }), ["reply", "helpful", "edit", "delete"]);
  assert.deepEqual(names({ own: true, state: "waiting" }), ["edit", "delete"]);
  assert.deepEqual(names({ state: "removed" }), []);
  assert.deepEqual(names({}, ["reply"]), ["reply"]);
  assert.deepEqual(names({ actions: ["delete"] }), ["delete"]);
});

test("removed comments do not count and long ones start short", () => {
  assert.equal(
    readableComments([
      { replies: [{}, { state: "removed" }] },
      { state: "removed", replies: [{}] },
    ]),
    3,
  );
  assert.equal(isLong("a".repeat(421)), true);
  assert.equal(isLong("a\n".repeat(9)), true);
  assert.equal(isLong("short"), false);
});
