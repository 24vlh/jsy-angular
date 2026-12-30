import assert from "node:assert/strict";
import test from "node:test";
import { durationParts, sizeText } from "../projects/jsy-angular/src/amounts.ts";
import { retryDelay } from "../projects/jsy-angular/src/connection-state.ts";
import {
  nextSort,
  pageCount,
  pageList,
  pageRange,
} from "../projects/jsy-angular/src/data/pagination-state.ts";
import { readDisplayChoice } from "../projects/jsy-angular/src/display-options.ts";
import {
  dateTimeFault,
  momentIn,
  splitLocal,
  withinHours,
} from "../projects/jsy-angular/src/forms/date-time-state.ts";
import { errorTexts } from "../projects/jsy-angular/src/forms/field-state.ts";
import { fileAccepted, fileIssue, fileSize } from "../projects/jsy-angular/src/forms/file-state.ts";
import {
  matchOptions,
  optionGroups,
  optionPart,
  optionPartOf,
  orderOptions,
  stepOption,
} from "../projects/jsy-angular/src/forms/search-state.ts";
import { barsHeight, floatingPlace } from "../projects/jsy-angular/src/position.ts";
import { safeJson } from "../projects/jsy-angular/src/safe-json.ts";
import { sameList, sameRecord } from "../projects/jsy-angular/src/same.ts";
import { documentTitle, headElements } from "../projects/jsy-angular/src/site/head-state.ts";
import {
  calendarTime,
  dateText,
  dayIn,
  daysBetween,
  relativeTime,
  timeOf,
} from "../projects/jsy-angular/src/time-state.ts";

test("pages show the ends, the neighbours and no gap of one", () => {
  assert.deepEqual(pageList(1, 1), [1]);
  assert.deepEqual(pageList(1, 400), [1, 2, -400, 400]);
  assert.deepEqual(pageList(4, 7), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(pageList(200, 400), [1, -199, 199, 200, 201, -400, 400]);
  for (const [page, count] of [
    [1, 9],
    [5, 9],
    [9, 9],
    [2, 3],
  ]) {
    const list = pageList(page, count);
    assert.equal(new Set(list).size, list.length, `${page} of ${count}`);
  }
  assert.equal(pageCount(0, 25), 1);
  assert.equal(pageCount(26, 25), 2);
  assert.deepEqual(pageRange(2, 25, 30), { first: 26, last: 30, total: 30 });
  assert.deepEqual(pageRange(1, 25, 0), { first: 0, last: 0, total: 0 });
});

test("a column sorts upwards first and then turns", () => {
  const up = nextSort(null, "size");
  assert.deepEqual(up, { field: "size", direction: "ascending" });
  assert.equal(nextSort(up, "size").direction, "descending");
  assert.equal(nextSort(nextSort(up, "size"), "size").direction, "ascending");
  assert.equal(nextSort(up, "name").direction, "ascending");
});

test("relative time says when its words change", () => {
  const now = Date.UTC(2026, 11, 24, 12);
  assert.deepEqual(relativeTime(now - 20_000, now, "en"), { text: "now", next: 40_000 });
  assert.deepEqual(relativeTime(now - 330_000, now, "en"), { text: "5 minutes ago", next: 30_000 });
  assert.equal(relativeTime(now - 86_400_000, now, "en").text, "yesterday");
  assert.equal(relativeTime(now - 40 * 86_400_000, now, "en").next, null);
  const later = relativeTime(now + 7_200_000, now, "en");
  assert.equal(later.text, "in 2 hours");
  // One tick later the words are different.
  assert.equal(relativeTime(now + 7_200_000, now + later.next, "en").text, "in 1 hour");
  assert.equal(timeOf("no date"), null);
});

test("no line ends inside a date or an hour", () => {
  const time = Date.UTC(2026, 11, 21, 15, 15);
  const say = (locale, options) =>
    dateText(new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options }), time)
      .split(" ")
      .map((part) => part.replaceAll(/[\u00a0\u202f]/g, "_"));
  const both = { dateStyle: "medium", timeStyle: "short" };
  assert.deepEqual(say("en-GB", both), ["21_Dec_2026,", "15:15"]);
  assert.deepEqual(say("en-US", both), ["Dec_21,_2026,", "3:15_PM"]);
  assert.deepEqual(say("ru", { dateStyle: "long" }), ["21_декабря_2026_г."]);
  // The name of the day may stand alone on a line.
  const full = ["Monday,", "December_21,_2026", "at", "3:15_PM"];
  assert.deepEqual(say("en-US", { dateStyle: "full", timeStyle: "short" }), full);
});

test("a day has its name in the zone of the application", () => {
  // 00:30 on 21 December in Helsinki is still the evening before in London and New York.
  const now = Date.UTC(2026, 11, 20, 22, 30);
  const say = (time, zone, locale = "en-GB") => calendarTime(time, now, locale, zone).text;
  const night = Date.UTC(2026, 11, 20, 1, 15);
  assert.equal(say(night, "Europe/Helsinki"), "yesterday at 03:15");
  assert.equal(say(night, "Europe/London"), "today at 01:15");
  assert.equal(say(now + 86_400_000, "Europe/Helsinki"), "tomorrow at 00:30");
  assert.equal(say(Date.UTC(2026, 11, 1, 1, 15), "Europe/Helsinki"), "1\u00a0December at 03:15");
  assert.equal(
    say(Date.UTC(2025, 11, 1, 1, 15), "Europe/Helsinki"),
    "1\u00a0December\u00a02025 at 03:15",
  );
  assert.equal(say(night, "Europe/Helsinki", "de"), "gestern um 03:15");
  assert.equal(say(night, "Europe/Helsinki", "ro"), "ieri la 03:15");
  assert.equal(say(night, "Europe/Helsinki", "ru"), "вчера в 03:15");
  // The words of a day near today are looked at again when some zone has midnight.
  assert.equal(calendarTime(night, now, "en", "UTC").next, 900_000);
  assert.equal(calendarTime(now - 9 * 86_400_000, now, "en", "UTC").next, null);
});

test("a day is one day, also when the clocks change", () => {
  const day = dayIn("Europe/Helsinki");
  // The night of 25 October 2026 has 25 hours there, that of 28 March 2027 has 23.
  for (const [from, to] of [
    ["2026-10-24T21:00:00Z", "2026-10-25T22:00:00Z"],
    ["2027-03-27T22:00:00Z", "2027-03-28T21:00:00Z"],
  ]) {
    const [first, second] = [from, to].map((text) => day(Date.parse(text)));
    assert.equal(daysBetween(first, second), 1, `${first} to ${second}`);
    assert.equal(day(Date.parse(to) - 1000), first);
  }
  assert.equal(dayIn("UTC")(Date.UTC(2026, 11, 31, 23, 59)), "2026-12-31");
});

test("a number stays with its unit in every language", () => {
  const size = (bytes, locale = "en") => sizeText(bytes, locale);
  assert.deepEqual(
    [0, 1, 999, 1000, 360_400, 999_600, 2_440_000, 999_960_000, 42_100_000_000, 7.5e15].map(
      (bytes) => size(bytes),
    ),
    [
      "0\u00a0bytes",
      "1\u00a0byte",
      "999\u00a0bytes",
      "1\u00a0kB",
      "360\u00a0kB",
      "1\u00a0MB",
      "2.4\u00a0MB",
      "1\u00a0GB",
      "42.1\u00a0GB",
      "7,500\u00a0TB",
    ],
  );
  assert.equal(size(2_440_000, "ro"), "2,4\u00a0MB");
  const time = (seconds, largest) => durationParts(seconds, "en", largest).join(" ");
  assert.equal(time(4800), "1\u00a0hour 20\u00a0minutes");
  assert.equal(time(108_000), "30\u00a0hours");
  assert.equal(time(108_000, "day"), "1\u00a0day 6\u00a0hours");
  assert.equal(durationParts(120, "ro").join(" "), "2\u00a0minute");
  assert.deepEqual(durationParts(0, "en"), []);
  for (const locale of ["en", "de", "fr", "ro", "ru", "ja", "ar"])
    for (const text of [size(5_000_000, locale), ...durationParts(3661, locale)])
      assert.doesNotMatch(text, / /, `${locale}: ${text}`);
});

test("a clock time finds its moment, also when the clocks change", () => {
  const zone = "Europe/Helsinki";
  assert.equal(momentIn("2027-01-15T09:00", zone).toISOString(), "2027-01-15T07:00:00.000Z");
  assert.equal(momentIn("2027-07-15T09:00", zone).toISOString(), "2027-07-15T06:00:00.000Z");
  // 28 March 2027: 03:00 becomes 04:00, so 03:30 does not exist and moves on.
  assert.equal(momentIn("2027-03-28T03:30", zone).toISOString(), "2027-03-28T01:30:00.000Z");
  // 31 October 2027: 03:30 happens twice. The first one counts.
  assert.equal(momentIn("2027-10-31T03:30", zone).toISOString(), "2027-10-31T00:30:00.000Z");
  assert.equal(momentIn("soon", zone), null);
  assert.deepEqual(splitLocal("2027-03-01T09:00"), { date: "2027-03-01", time: "09:00" });
  assert.deepEqual(splitLocal("2027-03-01"), { date: "2027-03-01", time: null });
  assert.deepEqual(splitLocal("2027-03"), { date: null, time: null });
  assert.deepEqual(splitLocal(null), { date: null, time: null });
});

test("hours hold on every day, and both ends belong to them", () => {
  const day = (time) => withinHours(time, "09:00", "17:00");
  assert.deepEqual(["08:59", "09:00", "17:00", "17:01"].map(day), [false, true, true, false]);
  assert.deepEqual(["09:00:00", "17:00:00", "17:00:01"].map(day), [true, true, false]);
  const night = (time) => withinHours(time, "22:00", "06:00");
  const times = ["21:59", "22:00", "00:00", "06:00", "06:01"];
  assert.deepEqual(times.map(night), [false, true, true, true, false]);
  assert.deepEqual(
    [withinHours("00:00", undefined, "06:00"), withinHours("23:59", "22:00")],
    [true, true],
  );
  assert.equal(withinHours("12:00"), true);
});

test("a limit names the half that is wrong", () => {
  const limits = {
    min: "2027-06-01T08:00",
    max: "2027-06-30T18:00",
    minTime: "07:00",
    maxTime: "20:00",
  };
  const fault = (value, more) => dateTimeFault(value, { ...limits, ...more });
  assert.deepEqual(fault("2027-05-31T12:00"), { part: "date", limit: "min" });
  assert.deepEqual(fault("2027-07-01T12:00"), { part: "date", limit: "max" });
  assert.deepEqual(fault("2027-06-01T07:59"), { part: "time", limit: "min" });
  assert.deepEqual(fault("2027-06-30T18:01"), { part: "time", limit: "max" });
  assert.deepEqual(fault("2027-06-15T20:01"), { part: "time", limit: "hours" });
  for (const value of ["2027-06-01T08:00", "2027-06-30T18:00:00", "2027-06-15T07:00", "2027-06-15"])
    assert.equal(fault(value), null, value);
  // A limit without a time allows the whole day. An open time is late on no day.
  assert.equal(fault("2027-06-30T19:00", { max: "2027-06-30" }), null);
  assert.equal(fault("2027-06-01"), null);
  assert.deepEqual(fault("2027-05-31"), { part: "date", limit: "min" });
  assert.deepEqual(fault("10000-01-01T12:00"), { part: "date", limit: "max" });
  assert.equal(dateTimeFault("2027-06-15T03:00", {}), null);
});

test("search ignores accents and puts the best start first", () => {
  const options = [
    { id: "1", label: "New Orléans" },
    { id: "2", label: "Orleans", detail: "France" },
    { id: "3", label: "Timișoara", disabled: true },
  ];
  const ids = (query) => matchOptions(options, query).map((option) => option.id);
  assert.deepEqual(ids("orleans"), ["2", "1"]);
  assert.deepEqual(ids("france orl"), ["2"]);
  assert.deepEqual(ids("timisoara"), ["3"]);
  assert.deepEqual(ids(" "), ["1", "2", "3"]);
  assert.equal(stepOption(options, 1, "ArrowDown"), 0);
  assert.equal(stepOption(options, 0, "ArrowUp"), 1);
  assert.equal(stepOption(options, null, "ArrowUp"), 1);
  assert.equal(stepOption(options, 1, "Home"), 0);
  assert.equal(stepOption([options[2]], null, "Home"), null);
  assert.equal(stepOption([], null, "ArrowDown"), null);
});

test("a list of 5,000 options is drawn in parts", () => {
  const total = 5000;
  assert.deepEqual(optionPart({ from: 0, to: 0 }, 0, total), { from: 0, to: 100 });
  assert.deepEqual(optionPart({ from: 0, to: 100 }, 99, total), { from: 0, to: 100 });
  // The arrow keys and scrolling lead into the next hundred.
  assert.deepEqual(optionPart({ from: 0, to: 100 }, 100, total), { from: 0, to: 200 });
  assert.deepEqual(optionPart({ from: 300, to: 400 }, 299, total), { from: 200, to: 400 });
  // From the first option the arrow key goes to the last one.
  assert.deepEqual(optionPart({ from: 0, to: 100 }, 4999, total), { from: 4949, to: 5000 });
  assert.deepEqual(optionPart({ from: 0, to: 0 }, 2500, total), { from: 2450, to: 2550 });
  assert.deepEqual(optionPart({ from: 0, to: 0 }, 0, 3), { from: 0, to: 3 });
});

test("the drawn part of a list fits the list when it changes", () => {
  const top = { from: 0, to: 100 };
  // The list arrives after the words.
  assert.deepEqual(optionPartOf({ from: 0, to: 0 }, 0), { from: 0, to: 0 });
  assert.deepEqual(optionPartOf({ from: 0, to: 0 }, 5), { from: 0, to: 5 });
  assert.deepEqual(optionPartOf({ from: 0, to: 5 }, 8), { from: 0, to: 8 });
  // What somebody scrolled to stays, as far as the list is long enough.
  assert.deepEqual(optionPartOf({ from: 0, to: 300 }, 5000), { from: 0, to: 300 });
  assert.deepEqual(optionPartOf({ from: 2450, to: 2550 }, 4000), { from: 2450, to: 2550 });
  assert.deepEqual(optionPartOf({ from: 4900, to: 5000 }, 2000), { from: 1900, to: 2000 });
  assert.deepEqual(optionPartOf({ from: 4900, to: 5000 }, 7), { from: 0, to: 7 });
  assert.deepEqual(optionPartOf(top, 100), top);
});

test("options of a group stand together under its name", () => {
  const options = [
    { id: "1", label: "Pier", group: "Harbour" },
    { id: "2", label: "Basin", group: "Inland" },
    { id: "3", label: "Quay", group: "Harbour" },
    { id: "4", label: "Anywhere" },
  ];
  const ordered = orderOptions(options);
  assert.deepEqual(
    ordered.map((option) => option.id),
    ["1", "3", "2", "4"],
  );
  const groups = optionGroups(ordered, { from: 1, to: 4 });
  assert.deepEqual(
    groups.map(({ name, rows }) => [name, rows.map((row) => row.place)]),
    [
      ["Harbour", [1]],
      ["Inland", [2]],
      ["", [3]],
    ],
  );
  const flat = options.slice(3);
  assert.equal(orderOptions(flat), flat);
});

test("files are checked against the same list as the native field", () => {
  const picture = { name: "Pier.JPG", type: "image/jpeg", size: 2_400_000 };
  assert.equal(fileAccepted(picture, ".jpg, image/png"), true);
  assert.equal(fileAccepted(picture, "image/*"), true);
  assert.equal(fileAccepted({ name: "setup.exe", type: "" }, "image/*"), false);
  assert.equal(fileAccepted(picture, null), true);
  assert.equal(fileIssue(picture, 0, { maxSize: 1_000_000 }), "size");
  assert.equal(fileIssue(picture, 3, { maxFiles: 3 }), "count");
  assert.equal(fileIssue(picture, 2, { maxFiles: 3 }), null);
  assert.equal(fileSize(2_400_000, "en"), "2.4\u00a0MB");
  assert.equal(fileSize(1, "en"), "1\u00a0byte");
  assert.equal(fileSize(999, "en"), "999\u00a0bytes");
});

test("an error uses its own message, then the words for its rule", () => {
  const words = {
    required: "Fill in",
    min: (limit) => `From ${limit}`,
    max: (limit) => `To ${limit}`,
    minLength: (limit) => `${limit} or more`,
    maxLength: (limit) => `${limit} or less`,
    email: "Address",
    number: "Digits",
    step: "Step",
    invalid: "Check",
  };
  const errors = [
    { kind: "required" },
    { kind: "min", min: 1200 },
    { kind: "maxLength", maxLength: 80 },
    { kind: "taken", message: "This name is taken" },
    { kind: "own rule" },
    { kind: "another rule" },
  ];
  assert.deepEqual(errorTexts(errors, words, "en"), [
    "Fill in",
    "From 1,200",
    "80 or less",
    "This name is taken",
    "Check",
  ]);
});

test("a floating part stays in the window and turns when there is no room", () => {
  const window = { width: 400, height: 300 };
  const part = { width: 120, height: 40 };
  const at = (top, left) => floatingPlace({ top, left, width: 40, height: 20 }, part, window);
  assert.deepEqual(at(150, 180), { left: 140, top: 104 });
  assert.deepEqual(at(20, 0), { left: 12, top: 46 });
  assert.deepEqual(at(270, 380), { left: 268, top: 224 });
  assert.equal(at(-30, 100), null);
  assert.equal(at(310, 100), null);
});

test("retries wait longer each time and end", () => {
  assert.equal(retryDelay(0), null);
  assert.deepEqual(
    [1, 2, 3, 9].map((count) => retryDelay(count)),
    [2000, 4000, 8000, 60_000],
  );
  assert.equal(retryDelay(3, { attempts: 3 }), null);
});

test("a stored preference keeps only what this version knows", () => {
  assert.deepEqual(readDisplayChoice('{"theme":"violet","scale":"900","other":1}'), {
    theme: "violet",
  });
  for (const text of [null, "", "no json", "3", "null", "[]"])
    assert.deepEqual(readDisplayChoice(text), {});
});

test("a page head is complete, absolute and safe", () => {
  const site = { name: "Harbour", address: "https://example.org", locale: "en-GB" };
  const page = {
    title: "Tides",
    address: "/tides?x=1",
    description: "",
    image: { url: "/tide.jpg", alt: "The pier", width: 1200, height: 630 },
    data: { "@type": "Article", name: "</script><script>alert(1)</script>" },
  };
  const elements = headElements(page, site);
  const find = (key) =>
    elements.find(({ attributes: a }) => [a.name, a.property, a.rel].includes(key))?.attributes;
  assert.equal(find("canonical").href, "https://example.org/tides?x=1");
  assert.equal(find("og:image").content, "https://example.org/tide.jpg");
  assert.equal(find("og:locale").content, "en_GB");
  assert.equal(find("description"), undefined);
  assert.doesNotMatch(elements.at(-1).text, /[<>]/);
  assert.equal(JSON.parse(elements.at(-1).text).name, page.data.name);
  const hidden = headElements({ ...page, hidden: true }, site);
  assert.ok(hidden.some(({ attributes }) => attributes.content === "noindex"));
  assert.ok(!hidden.some(({ attributes }) => attributes.rel === "canonical"));
  const bad = headElements({ title: "x", address: "javascript:alert(1)" }, site);
  assert.ok(!bad.some(({ attributes }) => attributes.rel === "canonical"));
  assert.equal(documentTitle(page, site), "Tides · Harbour");
  assert.equal(documentTitle({ title: "Harbour" }, site), "Harbour");
  assert.equal(safeJson("a&b"), '"a\\u0026b"');
});

test("a page names its address also in a browser without URL.parse", (context) => {
  const { parse } = URL;
  context.after(() => {
    URL.parse = parse;
  });
  // Chrome before 126, Firefox before 126 and Safari before 18.
  delete URL.parse;
  const [link] = headElements(
    { title: "Tides", address: "/tides", hidden: false },
    {
      name: "Harbour",
      address: "https://harbour.example",
    },
  ).filter(({ attributes }) => attributes.rel === "canonical");
  assert.equal(link.attributes.href, "https://harbour.example/tides");
});

test("a message stands above the tallest bar that reaches the lower half of the window", () => {
  assert.equal(barsHeight([], 800), 0);
  assert.equal(
    barsHeight(
      [
        { top: 736, height: 64 },
        { top: 690.4, height: 109.6 },
      ],
      800,
    ),
    110,
  );
  // At the end of its list, hidden, or below the window.
  assert.equal(
    barsHeight(
      [
        { top: 120, height: 64 },
        { top: 0, height: 0 },
      ],
      800,
    ),
    0,
  );
  assert.equal(barsHeight([{ top: 820, height: 64 }], 800), 0);
});

test("a list or a record without a change is the same", () => {
  const [one, two] = [{}, {}];
  assert.ok(sameList([one, two], [one, two]));
  assert.ok(!sameList([one, two], [two, one]));
  assert.ok(!sameList([one], [one, two]));
  assert.ok(sameRecord({ a: 1, b: one }, { b: one, a: 1 }));
  assert.ok(!sameRecord({ a: undefined }, { b: undefined }));
  assert.ok(!sameRecord({ a: 1 }, { a: 1, b: undefined }));
  assert.ok(sameRecord(null, null) && !sameRecord(null, {}) && !sameRecord({}, null));
});
