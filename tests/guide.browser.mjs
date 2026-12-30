// Opens every page of the guide as a reader does, then runs the checks in tests/guide.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { NOTHING, pageFaults } from "./page-check.mjs";
import { copyRights, groups, phone as onPhone, runCases, serve } from "./runner.mjs";

const folder = process.env.GUIDE_ROOT ?? "dist/docs/browser";
assert.ok(existsSync(resolve(folder, "index.html")), "Build the guide first");
const { origin, close } = await serve(folder, { fallback: true });
const phone = { viewport: { width: 390, height: 844 }, ...onPhone };
const clipboard = { permissions: copyRights };

async function open(page, path) {
  // The first pages of a cold machine take long.
  await page.goto(`${origin}/${path}`, { timeout: 20_000 });
  await page.locator("main h1").first().waitFor({ timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
}

/** Whether white words can be read on the ground of the page. */
const dark = (page) =>
  page.evaluate(() => {
    const brush = document.createElement("canvas").getContext("2d");
    brush.fillStyle = getComputedStyle(document.body).backgroundColor;
    brush.fillRect(0, 0, 1, 1);
    return Math.max(...brush.getImageData(0, 0, 1, 1).data.slice(0, 3)) < 80;
  });

const sound = async (page) => assert.deepEqual(await pageFaults(page), NOTHING);

/** The styles that the page tells the reader to copy have to be enough for its examples. */
async function listedStyles(page) {
  const block = page.locator("guide-imports > section pre code").last();
  if (!(await block.count())) return;
  const text = await block.textContent();
  const files = [...text.matchAll(/@24vlh\/jsy-css\/([\w/-]+\.css)/g)].map((match) => match[1]);
  assert.ok(files.length && !files.includes("all.css"), "No list of styles");
  // Only the stage holds the example. The frame around it, with its button, belongs to the guide.
  await page.evaluate(() => {
    window.measured = new Map();
  });
  // An example may finish loading in between. What it took out of the page itself has no look to compare.
  const measure = () =>
    page.evaluate(() => {
      const names = ["fontSize", "backgroundColor", "color", "borderRadius", "padding", "display"];
      if (!window.measured.size)
        for (const part of document.querySelectorAll(
          "section[guideExample]:not([entry]) .jsy-manual__stage *",
        )) {
          const words = part.className.baseVal ?? part.className;
          const key = `${part.tagName} ${words}`;
          if (words.includes("jsy-") && part.checkVisibility() && !window.measured.has(key))
            window.measured.set(key, part);
        }
      const rows = {};
      for (const [key, part] of window.measured) {
        const css = getComputedStyle(part);
        if (!part.isConnected) rows[key] = "gone";
        else if (part.checkVisibility()) rows[key] = names.map((name) => css[name]).join(" ");
      }
      return rows;
    });
  await page.addStyleTag({ content: "*, ::before, ::after { transition: none !important; }" });
  // The frame around an example loses its styles here. The example keeps the width it had in it.
  await page.evaluate(() => {
    const stages = [...document.querySelectorAll(".jsy-manual__stage")];
    const sizes = stages.map((stage) => [stage.clientWidth, getComputedStyle(stage).padding]);
    for (const [index, stage] of stages.entries())
      Object.assign(stage.style, { width: `${sizes[index][0]}px`, padding: sizes[index][1] });
  });
  // After a change WebKit gives a size that depends on the width of its frame only once the page is drawn.
  const drawn = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
  await drawn();
  const before = await measure();
  await page.evaluate(async (list) => {
    const all = document.querySelector('[href="/css/all.css"]');
    for (const file of list) {
      const link = Object.assign(document.createElement("link"), {
        rel: "stylesheet",
        href: `/css/${file}`,
      });
      const ready = new Promise((resolve, reject) => {
        link.onload = resolve;
        link.onerror = () => reject(new Error(`${file} is missing`));
      });
      all.before(link);
      await ready;
    }
    all.remove();
  }, files);
  await drawn();
  const after = await measure();
  const other = Object.keys(before).filter(
    (key) => after[key] !== "gone" && before[key] !== after[key],
  );
  assert.deepEqual(
    other.map((key) => `${key}: ${after[key]}`),
    other.map((key) => `${key}: ${before[key]}`),
    `The listed styles are not enough: ${other
      .slice(0, 3)
      .map((key) => `${key} has "${after[key]}" and should have "${before[key]}"`)
      .join(", ")}`,
  );
}

/** Where the words on the pictures of a page stand, and what they hide. */
const wordsOnPictures = (page) =>
  page.evaluate(async () => {
    const found = [];
    for (const words of document.querySelectorAll(".jsy-on-picture")) {
      const frame = words.parentElement;
      const picture = [...frame.querySelectorAll("img, video")].find((part) =>
        part.checkVisibility(),
      );
      frame.scrollIntoView({ block: "center", behavior: "instant" });
      await picture?.decode?.();
      const [own, all] = [words, picture ?? frame].map((part) => part.getBoundingClientRect());
      const ltr = getComputedStyle(frame).direction === "ltr";
      // In a corner it is close to both edges. The nearer half of the picture would not be enough.
      const near = (gap) => gap < 16;
      const row = near(own.top - all.top) ? "top" : near(all.bottom - own.bottom) ? "bottom" : "no";
      const left = near(own.left - all.left);
      const right = near(all.right - own.right);
      const column = left || right ? (left === ltr ? "start" : "end") : "corner";
      // Words that the browser puts into another order come in several pieces.
      const texts = document.createTreeWalker(words, NodeFilter.SHOW_TEXT);
      const pieces = [];
      while (texts.nextNode()) {
        const letters = document.createRange();
        letters.selectNodeContents(texts.currentNode);
        if (texts.currentNode.data.trim()) pieces.push(...letters.getClientRects());
      }
      const hides = [...frame.querySelectorAll("a, button, .jsy-poster__play")].some((part) => {
        const box = part.getBoundingClientRect();
        return (
          box.left < own.right &&
          own.left < box.right &&
          box.top < own.bottom &&
          own.top < box.bottom
        );
      });
      found.push({
        words: words.textContent.trim(),
        corner: `${row} ${column}`,
        inside:
          own.left >= all.left &&
          own.right <= all.right &&
          own.top >= all.top &&
          own.bottom <= all.bottom,
        oneLine: pieces.length === 1 && own.height < 40,
        hides,
      });
    }
    return found;
  });
const onPicture = (corner, ...texts) =>
  texts.map((words) => ({ words, corner, inside: true, oneLine: true, hides: false }));
// Usually a picture is free. Only one card has words there, on purpose.
const pictures = {
  video: [],
  embeds: [],
  queue: [],
  previews: onPicture("bottom end", "4 parts"),
  "live-events": [],
};

const catalogue = await readFile("projects/docs/src/catalogue.ts", "utf8");
const paths = [...catalogue.matchAll(/^\s+path: "([\w-]+)"/gm)].map((match) => match[1]);
const cases = paths.flatMap((path) => [
  {
    name: `${path}: wide`,
    async run({ page }) {
      await open(page, path);
      await sound(page);
      await listedStyles(page);
    },
  },
  {
    name: `${path}: phone, dark, right to left`,
    context: phone,
    async run({ page }) {
      await page.addInitScript(() => {
        localStorage.setItem("jsy-angular-guide", JSON.stringify({ appearance: "dark" }));
      });
      await open(page, path);
      await page.evaluate(() => {
        document.documentElement.dir = "rtl";
      });
      assert.ok(await dark(page), "The page is not dark");
      await sound(page);
    },
  },
]);

for (const [path, expected] of Object.entries(pictures))
  for (const dir of ["ltr", "rtl"])
    cases.push({
      name: `${path}: words on a picture, ${dir}`,
      context: dir === "rtl" ? phone : { viewport: { width: 1440, height: 960 } },
      async run({ page }) {
        await open(page, path);
        await page.evaluate((value) => {
          document.documentElement.dir = value;
        }, dir);
        const seen = () => wordsOnPictures(page);
        assert.deepEqual(await seen(), expected);
        if (!expected.length) return;
        // The same words without their style. When the check does not notice, it proves nothing.
        await page.addStyleTag({ content: ".jsy-on-picture { position: static !important; }" });
        assert.notDeepEqual(await seen(), expected);
      },
    });

const own = await groups("guide");
for (const [file, group] of Object.entries(own)) {
  assert.ok(file === "guide" || paths.includes(file), `No page for tests/guide/${file}.mjs`);
  const path = file === "guide" ? "start" : file;
  for (const [kind, context] of [
    ["checks", { viewport: { width: 1440, height: 960 }, ...clipboard }],
    ["phone", { ...phone, ...clipboard }],
  ])
    for (const [name, check] of Object.entries(group[kind] ?? {}))
      cases.push({
        name: `${file}: ${name}`,
        context,
        async run({ page, context: own }) {
          await open(page, path);
          await check({ page, context: own, example: (tag) => page.locator(tag), origin });
        },
      });
}

await runCases(cases, {
  out: resolve(process.env.PARTS_OUT ?? "dist/guide-failures"),
  warm: origin,
});
close();
