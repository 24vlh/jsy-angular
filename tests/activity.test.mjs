import assert from "node:assert/strict";
import test from "node:test";
import {
  activityDays,
  newerThan,
  sentence,
  shownChange,
} from "../projects/jsy-angular/src/operations/activity-state.ts";

const entry = (id, time) => ({ id, time, by: null, what: "" });
const NOW = Date.parse("2026-12-30T10:00:00Z");

test("a day begins at midnight in the zone of the application", () => {
  const entries = [
    entry("before", "2026-12-29T21:59:00Z"),
    entry("after", "2026-12-29T22:01:00Z"),
    entry("old", "2026-10-25T00:30:00Z"),
  ];
  const days = (zone) =>
    activityDays(entries, NOW, "en", zone, "Without a time").map(({ label, entries }) => [
      label,
      entries.map(({ id }) => id),
    ]);
  assert.deepEqual(days("Europe/Helsinki").slice(0, 2), [
    ["Today", ["after"]],
    ["Yesterday", ["before"]],
  ]);
  assert.deepEqual(days("UTC")[0], ["Yesterday", ["after", "before"]]);
});

test("an entry whose time cannot be read is shown at the end", () => {
  const days = activityDays(
    [entry("broken", "soon"), entry("good", NOW)],
    NOW,
    "en",
    "UTC",
    "Without a time",
  );
  assert.deepEqual(
    days.map(({ key, label, entries }) => [key, label, entries.length]),
    [
      [days[0].key, "Today", 1],
      ["undated", "Without a time", 1],
    ],
  );
});

test("a change tells the value before and the one after", () => {
  assert.equal(shownChange({ label: "Port", before: "80", after: "443" }).kind, "changed");
  assert.equal(shownChange({ label: "Port", after: "443" }).kind, "added");
  assert.equal(shownChange({ label: "Port", before: null, after: "443" }).kind, "added");
  assert.equal(shownChange({ label: "Port", before: "80" }).kind, "removed");
  assert.equal(shownChange({ label: "Port" }).kind, "unknown");
  assert.deepEqual(shownChange({ label: "Rows", value: "412" }), {
    kind: "value",
    label: "Rows",
    value: "412",
  });
});

test("an empty value is a value and no missing one", () => {
  assert.deepEqual(shownChange({ label: "Note", before: "", after: "Dry" }), {
    kind: "changed",
    label: "Note",
    before: "",
    after: "Dry",
  });
});

test("a secret leaves nothing behind, also when the application sent its values", () => {
  const change = shownChange({
    label: "Password",
    secret: true,
    before: "winter",
    after: "summer",
    value: "autumn",
  });
  assert.deepEqual(change, { kind: "secret", label: "Password" });
});

test("a sentence puts a space before words and none before a comma", () => {
  assert.deepEqual(
    sentence(["moved", { label: "North basin", href: "/north" }, ", then left"]).map(
      ({ label, gap }) => [label, gap],
    ),
    [
      ["moved", true],
      ["North basin", true],
      [", then left", false],
    ],
  );
  assert.deepEqual(sentence("signed in"), [{ label: "signed in", gap: true }]);
});

test("entries before the newest known one are new", () => {
  const shown = ["c", "b", "a"].map((id) => ({ id }));
  assert.equal(newerThan(shown, "a"), 2);
  assert.equal(newerThan(shown, "c"), 0);
  // The one that was known is gone. Then nothing can be told.
  assert.equal(newerThan(shown, "x"), 0);
  assert.equal(newerThan([], null), 0);
});
