import assert from "node:assert/strict";
import test from "node:test";
import { dayName, daysCount, dayTone } from "../projects/jsy-angular/src/operations/days-state.ts";
import { meterReading } from "../projects/jsy-angular/src/operations/meter-state.ts";
import {
  metricNews,
  metricRequest,
  metricState,
  readingText,
  sameMetric,
} from "../projects/jsy-angular/src/operations/metric-state.ts";

const reading = { value: 0, unit: "ms", observedAt: "2026-05-04T10:30:00Z", age: "Just now" };
const current = { sourceId: "in", source: "Input", label: "Delay", reading };
const missing = { ...current, reading: null, reason: "Waiting for a reading." };
const english = (value) => new Intl.NumberFormat("en").format(value);

test("zero is a reading, a broken number is none", () => {
  assert.equal(metricState(current), "current");
  assert.equal(metricState({ ...current, availability: "stale" }), "stale");
  assert.equal(metricState(missing), "missing");
  assert.equal(metricState({ ...current, availability: "missing" }), "missing");
  for (const value of [NaN, Infinity, "", " ", null, undefined])
    assert.equal(metricState({ ...current, reading: { ...reading, value } }), "missing");
  assert.equal(readingText(0, english), "0");
  assert.equal(readingText(0.1 + 0.2, english), "0.3");
  assert.equal(readingText("1,5", english), "1,5");
  assert.equal(readingText(NaN, english), null);
});

test("a request names the source and the reading on show", () => {
  assert.deepEqual(metricRequest(current), { sourceId: "in", observedAt: reading.observedAt });
  assert.deepEqual(metricRequest(missing), { sourceId: "in", observedAt: null });
});

test("the passing of time alone is no news", () => {
  assert.ok(sameMetric(current, { ...current, reading: { ...reading, age: "2 minutes ago" } }));
  assert.equal(sameMetric(current, { ...current, reading: { ...reading, value: 1 } }), false);
  assert.equal(sameMetric(current, { ...current, refresh: { busy: true } }), false);
});

test("a screen reader hears a lost reading and an answer, not every new value", () => {
  const next = { ...current, reading: { ...reading, value: 7 } };
  const stale = { ...next, availability: "stale" };
  const news = (before, now, announce = "changes", asked = false) =>
    metricNews(before, now, announce, asked);
  assert.equal(news(current, next), false);
  assert.equal(news(current, next, "changes", true), true);
  assert.equal(news(next, stale), true);
  assert.equal(news(stale, next), true);
  assert.equal(news(current, missing), true);
  assert.equal(news(current, next, "all"), true);
  assert.equal(news(next, stale, "off", true), false);
  assert.equal(news(current, { ...missing, sourceId: "out" }), false);
});

test("a meter stays inside its scale and warns from its limits on", () => {
  const disk = { min: 0, max: 256, warnAt: 200, criticalAt: 240 };
  assert.deepEqual(meterReading(64, disk), { value: 64, share: 0.25, tone: null });
  assert.equal(meterReading(200, disk).tone, "warning");
  assert.equal(meterReading(240, disk).tone, "negative");
  assert.deepEqual(meterReading(300, disk), { value: 256, share: 1, tone: "negative" });
  assert.deepEqual(meterReading(-4, { min: 0, max: 100 }), { value: 0, share: 0, tone: null });
  assert.equal(meterReading(42, { min: 20, max: 20 }), null);
  for (const value of [null, undefined, NaN, Infinity])
    assert.equal(meterReading(value, disk), null);
});

test("a day keeps its date in every time zone and counts only with a result", () => {
  const format = new Intl.DateTimeFormat("en", { day: "numeric", month: "long", timeZone: "UTC" });
  assert.equal(dayName("2026-05-04", format), "May\u00a04");
  assert.equal(dayName("last Monday", format), "last Monday");
  assert.equal(dayName("2026-13-40", format), "2026-13-40");
  const days = ["positive", "warning", "negative", "none", undefined, "positive"].map((tone) => ({
    date: "2026-05-04",
    text: "Saved",
    tone,
  }));
  assert.deepEqual(days.map(dayTone), ["positive", "warning", "negative", null, null, "positive"]);
  assert.deepEqual(daysCount(days), { good: 2, total: 4 });
});
