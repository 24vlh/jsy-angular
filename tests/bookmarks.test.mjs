import assert from "node:assert/strict";
import test from "node:test";
import {
  applyBookmarkChange,
  bookmarkIndex,
  compareBookmarks,
  saveRequest,
} from "../projects/jsy-angular/src/content/bookmark-state.ts";

const place = { id: "page", label: "Dawn", version: "first", href: "#page" };
const cue = { id: "intro", label: "Opening", version: "v1", seconds: 0 };
const list = { profileId: "reader", revision: 2, items: [place] };

test("a save proposes one precise destination against a single collection revision", () => {
  const add = saveRequest(list, cue, true);
  const next = applyBookmarkChange(list, add);
  assert.deepEqual(next, { ...list, revision: 3, items: [place, cue] });
  assert.equal(applyBookmarkChange(next, add), null);
  assert.equal(applyBookmarkChange({ ...list, profileId: "visitor" }, add), null);
  assert.deepEqual(applyBookmarkChange(next, saveRequest(next, place, false)).items, [cue]);
  assert.deepEqual(list.items, [place]);
});

test("refuse a stale edition, a changed cue or a silent replacement", () => {
  const remove = saveRequest(list, place, false);
  for (const changed of [{ version: "second" }, { href: "#other" }, { seconds: 0 }]) {
    const current = { ...list, items: [{ ...place, ...changed }] };
    assert.equal(applyBookmarkChange(current, remove), null);
    assert.equal(applyBookmarkChange(list, saveRequest(list, current.items[0], true)), null);
  }
  const missing = { ...cue, unavailable: "Removed" };
  assert.equal(applyBookmarkChange(list, saveRequest(list, missing, true)), null);
  const old = { ...list, items: [missing] };
  assert.deepEqual(applyBookmarkChange(old, saveRequest(old, missing, false)).items, []);
});

test("imports group repeated proposals and isolate conflicting destinations", () => {
  const newer = { ...place, version: "second" };
  const incoming = [cue, newer, { ...cue, label: "Opening note" }, newer];
  const preview = compareBookmarks(list, incoming);
  assert.deepEqual(preview, {
    additions: [cue],
    existing: [],
    conflicts: [{ current: place, incoming: [newer] }],
  });
  assert.deepEqual(compareBookmarks(list, incoming), preview);
  const after = applyBookmarkChange(list, saveRequest(list, cue, true));
  assert.deepEqual(compareBookmarks(after, incoming), {
    ...preview,
    additions: [],
    existing: [cue],
  });
  const moved = { ...cue, seconds: 12 };
  assert.deepEqual(compareBookmarks(list, [cue, moved, moved]).conflicts, [
    { current: undefined, incoming: [cue, moved] },
  ]);
});

test("a bad row from the server is left out and the list still shows", (t) => {
  const { mock } = t.mock.method(console, "error", () => {});
  const rows = [
    cue,
    cue,
    { ...place, href: " " },
    { ...place, id: "" },
    { ...place, id: "gone", label: null },
    ...[-1, Number.NaN, Number.POSITIVE_INFINITY].map((seconds, i) => ({
      ...cue,
      id: `${i}`,
      seconds,
    })),
    place,
  ];
  assert.deepEqual([...bookmarkIndex(rows).keys()], ["intro", "page"]);
  assert.equal(bookmarkIndex(rows), bookmarkIndex(rows), "Every button built its own index");
  assert.equal(mock.callCount(), 1);
  assert.deepEqual(compareBookmarks(list, rows.slice(1)).additions, [cue]);
  assert.equal(applyBookmarkChange(list, saveRequest(list, { ...cue, seconds: -1 }, true)), null);
});
