import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarFile,
  calendarName,
  countdown,
  liveState,
  placeOf,
  untilChange,
  untilTick,
} from "../projects/jsy-angular/src/people/live-state.ts";

const minute = 60_000;
const start = Date.parse("2027-01-16T19:00:00Z");
const plan = { start, end: start + 60 * minute, soon: 15 * minute };

test("without a word of the server the plan decides", () => {
  const at = (minutes) => liveState(plan, start + minutes * minute);
  assert.deepEqual([-16, -15, 0, 59, 60, 9999].map(at), [
    "planned",
    "soon",
    "live",
    "live",
    "ended",
    "ended",
  ]);
});

test("an event that begins late is not live before the server says so", () => {
  const waiting = { ...plan, state: "planned" };
  assert.equal(liveState(waiting, start + 5 * minute), "soon");
  assert.equal(liveState({ ...plan, state: "live" }, start - 5 * minute), "live");
  assert.equal(liveState({ ...plan, state: "recording" }, start - 5 * minute), "recording");
});

test("the clock wakes for the next change only", () => {
  assert.equal(untilChange(plan, start - 20 * minute), 5 * minute);
  assert.equal(untilChange(plan, start), 60 * minute);
  assert.equal(untilChange(plan, start + 60 * minute), null);
  assert.equal(untilChange({ ...plan, state: "soon" }, start - 5 * minute), null);
  assert.equal(untilChange({ ...plan, state: "live" }, start - 20 * minute), null);
  assert.equal(untilTick(1500), 501);
  assert.equal(untilTick(3 * 86_400_000 + 1000), 1001);
});

test("a countdown shows what matters at its distance", () => {
  const read = (left, locale = "en") =>
    countdown(left, locale)
      .map(({ value, unit }) => `${value} ${unit}`)
      .join(" ");
  assert.equal(read(50 * 3_600_000), "02 days 02 hours 00 minutes");
  assert.equal(read(3_661_000), "01 hour 01 minute 01 second");
  assert.equal(read(59 * minute), "59 minutes 00 seconds");
  assert.equal(read(-5), "00 minutes 00 seconds");
  assert.equal(read(120_000, "de"), "02 Minuten 00 Sekunden");
  assert.equal(countdown(7_200_000, "ar")[0].unit.length > 0, true);
  assert.equal(placeOf("America/New_York"), "New York");
});

test("a calendar file holds the event and nothing breaks out of its line", () => {
  const file = calendarFile(
    {
      id: "night-watch",
      title: "Night watch; tides, lamps\nBEGIN:VEVENT",
      start,
      end: plan.end,
      description: "å".repeat(60),
      place: "Pier 4, North",
    },
    start,
  );
  const lines = file.split("\r\n");
  assert.equal(lines.at(-1), "");
  assert.ok(lines.includes("DTSTART:20270116T190000Z"));
  assert.ok(lines.includes("DTEND:20270116T200000Z"));
  assert.ok(lines.includes(String.raw`SUMMARY:Night watch\; tides\, lamps\nBEGIN:VEVENT`));
  assert.ok(lines.includes(String.raw`LOCATION:Pier 4\, North`));
  assert.equal(lines.filter((line) => line === "BEGIN:VEVENT").length, 1);
  assert.ok(lines.every((line) => new TextEncoder().encode(line).length <= 75));
  assert.match(file.replaceAll("\r\n ", ""), /DESCRIPTION:å{60}\r\n/);
  assert.equal(calendarName("Night watch, at the pier!"), "night-watch-at-the-pier.ics");
  assert.equal(calendarName("夜の港"), "夜の港.ics");
  assert.equal(calendarName("!!"), "event.ics");
});
