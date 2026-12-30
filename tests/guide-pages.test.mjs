import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { otherWords } from "../projects/docs/src/search-words.ts";

const docs = "projects/docs/src";
const catalogue = await readFile(`${docs}/catalogue.ts`, "utf8");
const paths = [...catalogue.matchAll(/^\s+path: "([\w-]+)"/gm)].map((match) => match[1]);
const pages = (await readdir(docs)).filter((name) => name.endsWith(".html"));
const links = (html) => [...html.matchAll(/routerLink="\/([\w-]+)"/g)].map((match) => match[1]);

test("every link in the guide leads to a page", async () => {
  for (const name of pages) {
    const missing = links(await readFile(`${docs}/${name}`, "utf8")).filter(
      (path) => !paths.includes(path),
    );
    assert.deepEqual(missing, [], name);
  }
});

test("the table of tasks leads to every page about a part", async () => {
  const listed = new Set(links(await readFile(`${docs}/choose.html`, "utf8")));
  // These two are the start of the guide and not a part.
  const others = paths.filter((path) => !["start", "choose"].includes(path));
  assert.deepEqual(
    others.filter((path) => !listed.has(path)),
    [],
  );
});

test("every page has other words by which a reader finds it", () => {
  assert.deepEqual(Object.keys(otherWords).sort(), paths.toSorted());
  const pagesFor = (word) => paths.filter((path) => otherWords[path].split(" ").includes(word));
  // What people call these parts elsewhere.
  for (const [word, path] of [
    ["modal", "dialogs"],
    ["tooltip", "hints"],
    ["dropdown", "menus"],
    ["autocomplete", "searchable-selection"],
    ["datepicker", "calendar"],
    ["toast", "confirm"],
    ["undo", "confirm"],
    ["skeleton", "data-states"],
    ["wizard", "guided-forms"],
    ["lightbox", "images"],
    ["virtual", "long-table"],
  ])
    assert.ok(pagesFor(word).includes(path), `${word} does not lead to ${path}`);
});

test("the page about words names every part of a set", async () => {
  const labels = await readFile("projects/jsy-angular/src/labels.ts", "utf8");
  const [, set] = /export interface JsyLabels \{(.*?)\n\}/s.exec(labels);
  const html = await readFile(`${docs}/words.html`, "utf8");
  for (const [, name] of set.matchAll(/readonly (\w+):/g))
    assert.ok(html.includes(`<td><code>${name}</code></td>`), name);
});

test("the test on the testing page is the one that runs in the starter", async () => {
  const html = await readFile(`${docs}/testing.html`, "utf8");
  const text = (code) =>
    code
      .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(number))
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&amp;", "&");
  const blocks = [...html.matchAll(/<code>([^<]*\n[^<]*)<\/code>/g)].map(([, code]) => text(code));
  const starter = await readFile("projects/starter/src/app/visits.spec.ts", "utf8");
  const lines = new Set(starter.split("\n").map((line) => line.trim()));
  for (const block of blocks)
    for (const line of block.split("\n")) assert.ok(lines.has(line.trim()), line);
});

test("the testing page names every handle", async () => {
  const html = await readFile(`${docs}/testing.html`, "utf8");
  const entry = await readFile("projects/jsy-angular/src/testing/public-api.ts", "utf8");
  for (const name of entry.match(/\w+Harness\b/g))
    if (name !== "JsyControlHarness") assert.ok(html.includes(`<code>${name}</code>`), name);
});
