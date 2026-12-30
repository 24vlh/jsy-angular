import assert from "node:assert/strict";
import test from "node:test";
import { currentMark } from "../projects/jsy-angular/src/current-page.ts";
import {
  activeFilters,
  applyFilters,
  readFilters,
  setFilter,
  writeFilters,
} from "../projects/jsy-angular/src/find/filter-state.ts";
import { markMatches } from "../projects/jsy-angular/src/find/marked-state.ts";
import {
  shortcutAria,
  shortcutKeys,
  shortcutPressed,
  shortcutWrites,
} from "../projects/jsy-angular/src/find/shortcut-state.ts";
import {
  addRecent,
  groupSuggestions,
  matchSuggestions,
  readRecent,
  stepRow,
} from "../projects/jsy-angular/src/find/suggestion-state.ts";
import { currentEntry, headerAway } from "../projects/jsy-angular/src/site/header-state.ts";

const marked = (text, query) =>
  markMatches(text, query)
    .map((part) => (part.match ? `[${part.text}]` : part.text))
    .join("");

test("matches are marked in the original letters", () => {
  assert.equal(marked("New Orléans", "orleans"), "New [Orléans]");
  assert.equal(marked("New Orle\u0301ans", "orle"), "New [Orle\u0301]ans");
  assert.equal(marked("Tide after tide", "tide"), "[Tide] after [tide]");
  assert.equal(marked("North basin", "ba nort"), "[Nort]h [ba]sin");
  // Two words that overlap give one mark.
  assert.equal(marked("Harbour", "harb arbo"), "[Harbo]ur");
  // One letter that becomes two, and signs with a meaning in a pattern.
  assert.equal(marked("İzmir (old)", "izmir (old"), "[İzmir] [(old])");
  assert.equal(marked("🌊 wave", "wave"), "🌊 [wave]");
  assert.equal(marked("<b>pier</b>", "pier"), "<b>[pier]</b>");
  assert.equal(marked("pier", " "), "pier");
  assert.deepEqual(markMatches("", "x"), [{ text: "", match: false }]);
});

const pages = [
  { id: "1", label: "Old pier", group: "Stations" },
  { id: "2", label: "Pier chart", group: "Articles" },
  { id: "3", label: "Pier north", group: "Stations" },
  { id: "4", label: "Appearance", words: "dark night", group: "Do" },
  { id: "5", label: "pier", query: "pier", group: "Recent" },
];

test("suggestions keep their groups and put the best start first in each", () => {
  const ids = (query) => matchSuggestions(pages, query).map(({ id }) => id);
  assert.deepEqual(ids("pier"), ["3", "1", "2"]);
  assert.deepEqual(ids("night"), ["4"]);
  assert.deepEqual(ids("lake"), []);
  assert.equal(matchSuggestions(pages, " "), pages);
});

test("a long group ends with a way to the rest", () => {
  const options = Array.from({ length: 6 }, (_, index) => ({ id: `${index}`, label: `${index}` }));
  const [group] = groupSuggestions(options, 4);
  assert.equal(group.total, 6);
  assert.equal(group.rows.length, 5);
  assert.equal(group.rows[4].option, null);
  assert.deepEqual(
    group.rows.map((row) => row.place),
    [0, 1, 2, 3, 4],
  );
  const [whole] = groupSuggestions(options, 4, new Set([""]));
  assert.equal(whole.rows.length, 6);
  // The first new entry stands where the way to the rest was.
  assert.equal(whole.rows[group.rows[4].place].option.id, "4");
  // The row for the rest would hide only one entry.
  assert.equal(groupSuggestions(options.slice(0, 5), 4)[0].rows.length, 5);
  // The server repeats an entry of the page.
  assert.equal(groupSuggestions([...options, options[0]], 9)[0].total, 6);
});

test("the arrows pass the field and what is not available", () => {
  const [{ rows }] = groupSuggestions(
    [
      { id: "a", label: "a" },
      { id: "b", label: "b", disabled: true },
      { id: "c", label: "c" },
    ],
    9,
  );
  assert.equal(stepRow(rows, null, 1, true), "entry a");
  assert.equal(stepRow(rows, "entry a", 1, true), "entry c");
  assert.equal(stepRow(rows, "entry c", 1, true), null);
  assert.equal(stepRow(rows, null, -1, true), "entry c");
  assert.equal(stepRow(rows, "entry c", 1, false), "entry a");
  assert.equal(stepRow([], null, 1, true), null);
  assert.equal(stepRow(rows, "gone", 1, false), "entry a");
});

test("recent searches survive broken storage and never repeat", () => {
  assert.deepEqual(readRecent("{"), []);
  assert.deepEqual(readRecent('{"a":1}'), []);
  assert.deepEqual(readRecent(null), []);
  assert.deepEqual(readRecent('["tide", 4, "", "pier"]'), ["tide", "pier"]);
  assert.deepEqual(addRecent(["tide", "Pier"], " pier "), ["pier", "tide"]);
  assert.equal(addRecent(["1", "2", "3", "4", "5"], "6").length, 5);
  const list = ["tide"];
  assert.equal(addRecent(list, " "), list);
});

const press = (key, more = {}) => ({
  key,
  code: `Key${key.toUpperCase()}`,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...more,
});

test("the same shortcut on a PC and on a Mac", () => {
  assert.deepEqual(shortcutKeys("Mod+K", false), ["Ctrl", "K"]);
  assert.deepEqual(shortcutKeys("Mod+Shift+p", true), ["⌘", "⇧", "P"]);
  assert.equal(shortcutAria("Mod+K", false), "Control+K");
  assert.equal(shortcutAria("Mod+K", true), "Meta+K");
  assert.equal(shortcutPressed(press("k", { ctrlKey: true }), "Mod+K", false), true);
  assert.equal(shortcutPressed(press("k", { metaKey: true }), "Mod+K", false), false);
  // Ctrl+K deletes to the end of the line on a Mac.
  assert.equal(shortcutPressed(press("k", { ctrlKey: true }), "Mod+K", true), false);
  assert.equal(shortcutPressed(press("k", { metaKey: true }), "Mod+K", true), true);
  assert.equal(
    shortcutPressed(press("K", { ctrlKey: true, shiftKey: true }), "Mod+K", false),
    false,
  );
  // AltGr reports Ctrl and Alt together and writes a sign.
  assert.equal(shortcutPressed(press("n", { altKey: true, ctrlKey: true }), "Alt+N", false), false);
  assert.equal(
    shortcutPressed({ ...press("n", { altKey: true }), key: "Dead" }, "Alt+N", true),
    true,
  );
  assert.equal(shortcutPressed(press("k"), "", false), false);
  // Shift and 7 write "&", "/" or something else, as the keyboard has it. The place of the key counts.
  const digit = { ctrlKey: true, shiftKey: true };
  for (const key of ["&", "/", "7"])
    assert.equal(
      shortcutPressed({ ...press("7", digit), key, code: "Digit7" }, "Mod+Shift+7", false),
      true,
    );
  assert.equal(
    shortcutPressed({ ...press("8", digit), key: "7", code: "Digit7" }, "Mod+Shift+8", false),
    false,
  );
  assert.equal(shortcutWrites("Alt+N", true), true);
  assert.equal(shortcutWrites("Alt+N", false), false);
  assert.equal(shortcutWrites("n", false), true);
  assert.equal(shortcutWrites("Mod+K", true), false);
});

const groups = [
  {
    id: "kind",
    label: "Kind",
    choices: [
      { value: "article", label: "Articles" },
      { value: "film", label: "Films" },
    ],
  },
  {
    id: "year",
    label: "Year",
    single: true,
    choices: [
      { value: "2025", label: "2025" },
      { value: "2026", label: "2026" },
    ],
  },
];

test("filters go into an address and come back", () => {
  const filters = readFilters(
    "?q=tide&kind=film&kind=article&kind=film&year=2026&year=2025",
    groups,
  );
  assert.deepEqual(filters, { kind: ["film", "article"], year: ["2026"] });
  const params = writeFilters("q=tide&kind=old&page=3", groups, filters);
  assert.equal(params.toString(), "q=tide&page=3&kind=film&kind=article&year=2026");
  assert.deepEqual(readFilters(params, groups), filters);
  assert.deepEqual(readFilters("kind=unknown&kind=", groups), {});
  // The choices may arrive after the address was read.
  assert.deepEqual(readFilters("kind=unknown", [{ id: "kind" }]), { kind: ["unknown"] });
  // A name that every object has is still only a name.
  assert.equal(writeFilters("", [{ id: "toString" }], {}).toString(), "");
  const original = new URLSearchParams("kind=film");
  writeFilters(original, groups, {});
  assert.equal(original.toString(), "kind=film", "The caller's address was changed");
});

test("one answer changes and the others stay", () => {
  const before = { kind: ["film"], year: ["2026"] };
  assert.deepEqual(setFilter(before, "kind", []), { year: ["2026"] });
  assert.deepEqual(setFilter(before, "kind", ["a", "a"]), { kind: ["a"], year: ["2026"] });
  assert.deepEqual(before, { kind: ["film"], year: ["2026"] });
});

test("every number says what a choice would leave", () => {
  const items = [
    { kind: "article", year: "2026" },
    { kind: "article", year: "2025" },
    { kind: "film", year: "2026" },
    { kind: null, year: "2026" },
  ];
  const result = applyFilters(items, groups, { kind: ["film"] }, (item, id) => item[id]);
  assert.deepEqual(result.items, [items[2]]);
  const counts = (index) => result.groups[index].choices.map(({ count }) => count);
  // The own answer does not make the other kinds disappear.
  assert.deepEqual(counts(0), [2, 1]);
  assert.deepEqual(counts(1), [0, 1]);
  const both = applyFilters(items, groups, { kind: ["film", "article"] }, (item, id) => item[id]);
  assert.equal(both.items.length, 3);
  assert.equal(applyFilters([], groups, {}, () => null).groups[0].choices[0].count, 0);
});

test("active filters name what they can and survive bad data", () => {
  assert.deepEqual(
    activeFilters(groups, { year: ["2026", "2025"], kind: ["film", "gone"], other: ["x"] }).map(
      ({ label }) => label,
    ),
    ["Films", "gone", "2026"],
  );
  assert.deepEqual(activeFilters(groups, { kind: "film" }), []);
});

const sections = [
  {
    label: "Stations",
    groups: [
      {
        links: [
          { label: "All", href: "/stations" },
          { label: "North", href: "/stations/north/" },
        ],
      },
    ],
  },
  { label: "Guides", within: "/guides", groups: [{ links: [{ label: "Tides", href: "/tides" }] }] },
  { label: "Start", href: "/" },
];

test("the header marks the page or what stands closest above it", () => {
  const mark = (address, href) => currentMark(currentEntry(sections, address), href);
  assert.equal(mark("/stations/north?day=2#log", "/stations/north/"), "page");
  assert.equal(mark("/stations/north", "/stations"), null);
  assert.equal(mark("/stations/north/log", "/stations/north/"), "true");
  assert.equal(mark("/stations/south", "/stations"), "true");
  // Another word that begins the same is another page.
  assert.equal(mark("/stations-old", "/stations"), null);
  assert.equal(mark("/guides/chart", "/guides"), "true");
  assert.equal(mark("/", "/"), "page");
  assert.equal(currentEntry(sections, "/about"), null);
  assert.equal(currentMark(null, "/"), null);
});

test("the header leaves on the way down and comes back on the way up", () => {
  let place = { top: 0, away: false };
  const move = (top) => {
    place = headerAway(place, top, 64);
    return place.away;
  };
  assert.equal(move(40), false, "The header still shows its place at the top");
  assert.equal(move(200), true);
  assert.equal(move(196), true, "A small movement changed it");
  assert.equal(move(190), false);
  // Many small steps down count together.
  move(195);
  assert.equal(move(199), true);
  assert.equal(move(-30), false);
});
