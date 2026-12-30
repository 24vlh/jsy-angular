import assert from "node:assert/strict";
import test from "node:test";
import {
  addTags,
  leftReasons,
  sameTag,
  separates,
  splitTags,
  suggestTags,
} from "../projects/jsy-angular/src/forms/tag-state.ts";

test("a list is split at commas, semicolons, tabs and line ends", () => {
  assert.deepEqual(splitTags(" tide, spring   tide;\tfog\r\n\n,storm , "), [
    "tide",
    "spring tide",
    "fog",
    "storm",
  ]);
  assert.deepEqual(splitTags(" , ;"), []);
  assert.deepEqual(
    [separates("a,"), separates("a b"), separates(""), separates(null)],
    [true, false, false, false],
  );
});

test("capitals make no other value, accents do, and both ways to write an accent are one", () => {
  assert.equal(sameTag("Tide", " tide "), true);
  assert.equal(sameTag("cote", "côte"), false);
  assert.equal(sameTag("co\u0302te", "c\u00f4te"), true);
});

test("what fits is added in its order, and the rest comes back with its reason", () => {
  const check = (tag) => (/^\w+$/.test(tag) ? null : "Only letters.");
  const typed = ["fog", "TIDE", "a b", "storm", "Fog", "x y", "lock"];
  const { tags, added, left } = addTags(["tide"], typed, { known: ["Storm"], limit: 3, check });
  // The spelling of a known value wins.
  assert.deepEqual(tags, ["tide", "fog", "Storm"]);
  assert.deepEqual(added, ["fog", "Storm"]);
  assert.deepEqual(left, [
    { tag: "tide", kind: "again" },
    { tag: "a b", kind: "wrong", why: "Only letters." },
    { tag: "fog", kind: "again" },
    { tag: "x y", kind: "wrong", why: "Only letters." },
    { tag: "lock", kind: "full" },
  ]);
  const words = {
    again: (tags) => `again ${tags.join("+")}`,
    refused: (tags, why) => `${tags.join("+")}: ${why}`,
    full: "full",
  };
  assert.deepEqual(leftReasons(left, words), ["again tide+fog", "a b+x y: Only letters.", "full"]);
  // Alone in the field, everybody sees which one is meant.
  assert.deepEqual(leftReasons([left[1]], words), ["Only letters."]);
  assert.deepEqual(leftReasons([], words), []);
});

test("suggestions leave out what is chosen and begin with the best start", () => {
  const known = ["low tide", "tide", "Tidal lock", "fog"];
  assert.deepEqual(suggestTags(known, ["TIDE"], ""), ["low tide", "Tidal lock", "fog"]);
  assert.deepEqual(suggestTags(known, [], "tid"), ["tide", "Tidal lock", "low tide"]);
  assert.deepEqual(suggestTags(known, [], "lock tid"), ["Tidal lock"]);
  assert.deepEqual(suggestTags(known, [], "storm"), []);
});
