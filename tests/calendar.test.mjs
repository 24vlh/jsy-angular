import assert from "node:assert/strict";
import test from "node:test";
import {
  insideLimits,
  isDay,
  moveDay,
  nextChoice,
  periodDays,
  periodMoments,
  rangePart,
  weekStart,
  weeksOf,
  within,
} from "../projects/jsy-angular/src/calendar/calendar-state.ts";

test("a move by months keeps the day or takes the last one of a shorter month", () => {
  assert.equal(moveDay("2027-01-31", { months: 1 }), "2027-02-28");
  assert.equal(moveDay("2028-01-31", { months: 1 }), "2028-02-29");
  assert.equal(moveDay("2028-02-29", { years: 1 }), "2029-02-28");
  assert.equal(moveDay("2027-03-31", { months: -1 }), "2027-02-28");
  assert.equal(moveDay("2027-01-03", { days: -6 }), "2026-12-28");
  assert.equal(moveDay("2027-01-31", { months: 1, days: 1 }), "2027-03-01");
  // The clocks change in between. A plain day knows nothing of it.
  assert.equal(moveDay("2027-03-27", { days: 2 }), "2027-03-29");
});

test("only a day that exists is a day", () => {
  assert.deepEqual(["2027-02-28", "2027-02-30", "2027-2-3", "", null, "2027-13-01"].map(isDay), [
    true,
    false,
    false,
    false,
    false,
    false,
  ]);
});

test("a month has its weeks from the first day of the week in that language", () => {
  const places = ["en-US", "en-GB", "de", "ar-EG", "he", "dv"];
  const expected = [0, 1, 1, 6, 0, 5];
  assert.deepEqual(places.map(weekStart), expected);
  // Firefox before 153 does not know it, and Node.js can leave it out. The answer is the same.
  const names = ["getWeekInfo", "weekInfo"];
  const own = names.map((name) => Object.getOwnPropertyDescriptor(Intl.Locale.prototype, name));
  for (const name of names) delete Intl.Locale.prototype[name];
  try {
    assert.equal(new Intl.Locale("en-US").weekInfo, undefined);
    assert.deepEqual(places.map(weekStart), expected);
  } finally {
    names.forEach((name, at) => {
      if (own[at]) Object.defineProperty(Intl.Locale.prototype, name, own[at]);
    });
  }
  const monday = weeksOf("2027-03", 1);
  assert.deepEqual(monday[0], [
    "2027-03-01",
    "2027-03-02",
    "2027-03-03",
    "2027-03-04",
    "2027-03-05",
    "2027-03-06",
    "2027-03-07",
  ]);
  assert.equal(monday.length, 5);
  const sunday = weeksOf("2027-03", 0);
  assert.deepEqual(sunday[0].slice(0, 2), [null, "2027-03-01"]);
  // February 2027 begins on a Monday and fills four weeks. May 2027 begins on a Saturday and needs six.
  assert.deepEqual([weeksOf("2027-02", 1).length, weeksOf("2027-05", 1).length], [4, 6]);
  for (const start of [0, 1, 6])
    assert.deepEqual(
      weeksOf("2027-12", start).flat().filter(Boolean).length,
      31,
      `a week from ${start}`,
    );
});

test("the first choice begins a period and the second one ends it, in any order", () => {
  const nothing = { from: null, to: null };
  const begun = nextChoice(nothing, "2027-03-10");
  assert.deepEqual(begun, { from: "2027-03-10", to: null });
  assert.deepEqual(nextChoice(begun, "2027-03-12"), { from: "2027-03-10", to: "2027-03-12" });
  assert.deepEqual(nextChoice(begun, "2027-03-02"), { from: "2027-03-02", to: "2027-03-10" });
  assert.deepEqual(nextChoice(begun, "2027-03-10"), { from: "2027-03-10", to: "2027-03-10" });
  assert.deepEqual(nextChoice({ from: null, to: "2027-03-05" }, "2027-03-01"), {
    from: "2027-03-01",
    to: "2027-03-05",
  });
  assert.deepEqual(nextChoice({ from: "2027-03-01", to: "2027-03-05" }, "2027-03-03"), {
    from: "2027-03-03",
    to: null,
  });
});

test("a day knows its part in the period, also before the second choice", () => {
  const parts = (range, pointed) =>
    ["2027-03-01", "2027-03-02", "2027-03-03", "2027-03-04"].map((day) =>
      rangePart(day, range, pointed),
    );
  const whole = { from: "2027-03-01", to: "2027-03-03" };
  assert.deepEqual(parts(whole, "2027-03-04"), ["start", "middle", "end", null]);
  assert.deepEqual(parts({ from: "2027-03-02", to: null }, "2027-03-04"), [
    null,
    "start end",
    "preview",
    "preview",
  ]);
  assert.deepEqual(parts({ from: "2027-03-03", to: null }, "2027-03-01"), [
    "preview",
    "preview",
    "start end",
    null,
  ]);
  assert.deepEqual(parts({ from: null, to: null }, "2027-03-01"), [null, null, null, null]);
});

test("limits move a day and cut a period, and leave nothing of one outside", () => {
  const limits = { min: "2027-03-05", max: "2027-03-20" };
  assert.deepEqual(
    ["2027-03-01", "2027-03-10", "2027-04-01"].map((day) => within(day, limits)),
    ["2027-03-05", "2027-03-10", "2027-03-20"],
  );
  assert.deepEqual(insideLimits({ from: "2027-02-20", to: "2027-03-10" }, limits), {
    from: "2027-03-05",
    to: "2027-03-10",
  });
  assert.equal(insideLimits({ from: "2027-02-01", to: "2027-02-28" }, limits), null);
  assert.equal(insideLimits({ from: "2027-04-01", to: "2027-04-02" }, limits), null);
  assert.deepEqual(insideLimits({ from: "2027-04-01", to: "2027-04-02" }, {}), {
    from: "2027-04-01",
    to: "2027-04-02",
  });
});

test("a period across a year and a clock change has whole days and true moments", () => {
  assert.equal(periodDays({ from: "2026-12-28", to: "2027-01-03" }), 7);
  assert.equal(periodDays({ from: "2027-03-28", to: "2027-03-28" }), 1);
  const hours = (period, zone) => {
    const { from, until } = periodMoments(period, zone);
    return [from.toISOString(), (until - from) / 3_600_000];
  };
  const one = (day) => ({ from: day, to: day });
  assert.deepEqual(hours(one("2027-03-28"), "Europe/Helsinki"), ["2027-03-27T22:00:00.000Z", 23]);
  assert.deepEqual(hours(one("2027-10-31"), "Europe/Helsinki"), ["2027-10-30T21:00:00.000Z", 25]);
  assert.deepEqual(hours({ from: "2026-12-28", to: "2027-01-03" }, "UTC"), [
    "2026-12-28T00:00:00.000Z",
    168,
  ]);
  // In Cairo the clocks jump at midnight, so this day begins at one o'clock.
  assert.deepEqual(hours(one("2027-04-30"), "Africa/Cairo"), ["2027-04-29T22:00:00.000Z", 23]);
  assert.equal(periodMoments({ from: "2027-03-01", to: "" }, "UTC"), null);
});
