import assert from "node:assert/strict";
import { test } from "node:test";
import { currentAmong, currentMark } from "../projects/jsy-angular/src/current-page.ts";
import { barOf } from "../projects/jsy-angular/src/frame/app-menu-state.ts";
import { roomFor } from "../projects/jsy-angular/src/frame/segmented-state.ts";

test("a menu marks the page, or the entry closest above it", () => {
  const entries = [
    "/",
    "/boats",
    "/boats/north",
    "/boats?state=late",
    "/tides?day=2&harbour=north",
  ];
  const marked = (address) => {
    const current = currentAmong(entries, address);
    return entries
      .filter((href) => currentMark(current, href))
      .map((href) => [href, currentMark(current, href)]);
  };
  assert.deepEqual(marked("/"), [["/", "page"]]);
  assert.deepEqual(marked("/boats/"), [["/boats", "page"]]);
  assert.deepEqual(marked("/boats/north/log#top"), [["/boats/north", "true"]]);
  // The order of what stands behind the question mark does not matter, and more may stand there.
  assert.deepEqual(marked("/tides?harbour=north&day=2&print=1"), [
    ["/tides?day=2&harbour=north", "page"],
  ]);
  assert.deepEqual(marked("/boats?state=late"), [["/boats?state=late", "page"]]);
  assert.deepEqual(marked("/boats?state=here"), [["/boats", "page"]]);
  assert.deepEqual(marked("/tides"), []);
  assert.deepEqual(marked("/boats-old"), []);
});

test("a bar holds five pages, and of more three stay beside the button for the others", () => {
  const pages = (count, near = []) =>
    Array.from({ length: count }, (_, at) => ({
      href: `/${at}`,
      label: `${at}`,
      near: near.includes(at),
    }));
  const told = (entries) => {
    const { bar, rest } = barOf(entries);
    return [bar, rest].map((part) => part.map(({ label }) => label).join(""));
  };
  assert.deepEqual(told(pages(0)), ["", ""]);
  assert.deepEqual(told(pages(5, [4])), ["01234", ""]);
  assert.deepEqual(told(pages(6)), ["012", "345"]);
  assert.deepEqual(told(pages(7, [6, 2])), ["26", "01345"]);
  // More than three cannot stay, and the order of the menu decides.
  assert.deepEqual(told(pages(8, [7, 1, 3, 5])), ["135", "02467"]);
});

test("the room for a choice follows its words, icons and counts", () => {
  const room = (...labels) => roomFor(labels.map((label) => ({ value: label, label })));
  assert.ok(room("Port", "Starboard") < 14);
  assert.ok(room("Skua under repair", "Tern on her way", "Gull in the harbour") > 30);
  // A short word keeps a target for a finger.
  assert.equal(room("A", "B", "C"), room("I", "J", "K"));
  assert.ok(room("A", "B", "C") >= 3 * 2.75);
  assert.ok(room("今日の船", "明日の船") > room("Abcd", "Efgh"));
  const icon = { d: "M4 17h16", solid: false, surface: "" };
  const plain = [{ value: "a", label: "Arriving" }];
  assert.ok(roomFor([{ ...plain[0], icon }]) > roomFor(plain));
  assert.ok(roomFor([{ ...plain[0], count: 1200 }]) > roomFor([{ ...plain[0], count: 2 }]));
});
