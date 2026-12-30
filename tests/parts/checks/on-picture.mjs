// Words on or below a picture on /on-picture: films, a queue, a card and an event.
import assert from "node:assert/strict";
import { playsAfter, serveFilm, youtube } from "../../films.mjs";
import { drawn, is } from "../../runner.mjs";

const WORDS = ".jsy-on-picture, .jsy-scene";
/** Where the length or the state stands when nobody asked for the picture. */
const below = {
  "#player": "1:01:05",
  "#outside": "10:35",
  "#small-player": "1:01:05",
  "#small-outside": "10:35",
  "#queue li": "1:01:05",
  "#event": "Live",
};
/** The corner and the words when somebody did. */
const corners = {
  "#small-player": ["bottom end", "1:01:05"],
  "#small-outside": ["bottom end", "10:35"],
  "#queue li": ["bottom end", "1:01:05"],
  "#card": ["bottom end", "3 parts"],
  "#event": ["top start", "Live"],
  "#label": ["top start", "Recording"],
};
const TITLE = "3 crests at the Donaudampfschifffahrtsgesellschaftspier";
const FRIENDS = "4 friends and one Big Buck Bunny";
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

async function start({ page, open }) {
  await page.route(/\/films\/north-basin\.webm$/, (route) =>
    serveFilm(route, ".cache/guide/films/north-basin.webm"),
  );
  const site = await youtube(page);
  // Without movement a preview has its button on the picture.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open("/on-picture");
  await page.locator("#card .jsy-preview__button").waitFor();
  return site;
}
async function turn(page) {
  await page.locator("#turn").click();
  await page.locator("#player .jsy-scene").waitFor();
  await page.locator("#outside .jsy-scene").waitFor();
}

/** The words of a place, the picture there, and whether both share any room. */
const place = (page, selector, words) =>
  page
    .locator(selector)
    .first()
    .evaluate((node, text) => {
      const box = (part) => {
        const { left, top, right, bottom } = part.getBoundingClientRect();
        return { left, top, right, bottom };
      };
      const meet = (a, b) =>
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      // The corners of a round sign are free.
      const covers = (a, part) => {
        const b = box(part);
        if (getComputedStyle(part).borderRadius !== "50%") return meet(a, b);
        const [x, y] = [(b.left + b.right) / 2, (b.top + b.bottom) / 2];
        const across = Math.max(a.left - x, 0, x - a.right);
        const down = Math.max(a.top - y, 0, y - a.bottom);
        return Math.hypot(across, down) < (b.right - b.left) / 2;
      };
      const found = [...node.querySelectorAll("*")].filter(
        (part) =>
          !part.children.length &&
          part.textContent.trim() === text &&
          part.checkVisibility() &&
          !part.closest(".jsy-sr-only"),
      );
      const picture = [...node.querySelectorAll("img, video")].find((part) =>
        part.checkVisibility(),
      );
      const label = found[0].closest(".jsy-on-picture") ?? found[0];
      const own = box(label);
      const all = box(picture);
      const ltr = getComputedStyle(node).direction === "ltr";
      const near = (gap) => gap >= 0 && gap < 16;
      const row = near(own.top - all.top) ? "top" : near(all.bottom - own.bottom) ? "bottom" : "no";
      const [left, right] = [near(own.left - all.left), near(all.right - own.right)];
      const column = left || right ? (left === ltr ? "start" : "end") : "corner";
      return {
        times: found.length,
        shared: meet(own, all),
        corner: `${row} ${column}`,
        inside: own.left >= all.left && own.right <= all.right && own.top >= all.top,
        // The picture of a film is a button itself, and the words stand in it.
        hides: [...node.querySelectorAll("button, .jsy-poster__play, .jsy-button")].some(
          (part) => part.checkVisibility() && !part.contains(label) && covers(own, part),
        ),
      };
    }, words);

/** The worst contrast between some words and what is really painted behind them. */
async function contrasts(page) {
  const texts = await page.evaluate(() => {
    const parts = document.querySelectorAll(
      ".jsy-on-picture, .jsy-scene__title, .jsy-scene__content > p",
    );
    const seen = [...parts].filter((part) => part.checkVisibility());
    return seen.map((part) => {
      // Only the words. A sign beside them has their colour and is no ground.
      const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      const written = [];
      while (texts.nextNode()) if (texts.currentNode.data.trim()) written.push(texts.currentNode);
      const range = document.createRange();
      range.setStart(written[0], 0);
      range.setEnd(written.at(-1), written.at(-1).data.length);
      const { left, top, width, height } = range.getBoundingClientRect();
      const { color } = getComputedStyle(part);
      return {
        words: part.textContent.trim(),
        color,
        x: left,
        y: top,
        width,
        height,
      };
    });
  });
  const style = await page.addStyleTag({
    content: `:is(.jsy-on-picture, .jsy-scene__content > :not(.jsy-button)),
      :is(.jsy-on-picture, .jsy-scene__content > :not(.jsy-button)) * { color: transparent !important; forced-color-adjust: none !important; }`,
  });
  const shot = await page.screenshot({ animations: "disabled" });
  await style.evaluate((node) => node.remove());
  return page.evaluate(
    async ({ texts, file }) => {
      const bytes = Uint8Array.from(atob(file), (letter) => letter.charCodeAt(0));
      const drawing = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const canvas = new OffscreenCanvas(drawing.width, drawing.height);
      const brush = canvas.getContext("2d", { willReadFrequently: true });
      brush.drawImage(drawing, 0, 0);
      const light = (color) => {
        const [red, green, blue] = [...color].map((part) =>
          part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4,
        );
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      };
      const paint = new OffscreenCanvas(1, 1).getContext("2d");
      return texts.map(({ words, color, x, y, width, height }) => {
        paint.fillStyle = color;
        paint.fillRect(0, 0, 1, 1);
        const own = light(paint.getImageData(0, 0, 1, 1).data.slice(0, 3));
        const { data } = brush.getImageData(x, y, Math.max(1, width), Math.max(1, height));
        let apart = 21;
        for (let at = 0; at < data.length; at += 4) {
          const ground = light(data.slice(at, at + 3));
          const [low, high] = own < ground ? [own, ground] : [ground, own];
          apart = Math.min(apart, (high + 0.05) / (low + 0.05));
        }
        return { words, apart: Math.round(apart * 100) / 100 };
      });
    },
    { texts, file: shot.toString("base64") },
  );
}

export const checks = {
  async "words stand below a picture, and in its corner only on purpose"({ page, open }) {
    await start({ page, open });
    assert.equal(await page.locator(WORDS).count(), 0);
    for (const [selector, words] of Object.entries(below)) {
      const seen = await place(page, selector, words);
      assert.deepEqual(
        [seen.times, seen.shared],
        [1, false],
        `${selector}: ${JSON.stringify(seen)}`,
      );
    }
    await turn(page);
    const wrong = [];
    for (const dir of ["ltr", "rtl"])
      for (const [width, size] of [
        [1280, 100],
        [360, 200],
      ]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(
          ([way, text]) => {
            document.documentElement.dir = way;
            document.documentElement.style.fontSize = `${text}%`;
          },
          [dir, size],
        );
        for (const [selector, [corner, words]] of Object.entries(corners)) {
          const seen = await place(page, selector, words);
          const right = seen.times === 1 && seen.inside && !seen.hides && seen.corner === corner;
          if (!right) wrong.push({ selector, dir, width, size, ...seen });
        }
        // A long word breaks, and nothing of the title is cut.
        const cut = await page.evaluate(() =>
          [...document.querySelectorAll(".jsy-scene, .jsy-scene__content > *")]
            .filter((part) => part.scrollWidth > part.clientWidth + 1)
            .map((part) => part.className),
        );
        if (cut.length) wrong.push({ dir, width, size, cut });
      }
    assert.deepEqual(wrong, []);
  },
  async "words on a picture can be read on every picture and in every look"({ page, open }) {
    await start({ page, open });
    await turn(page);
    // All of it in one window. A picture of the whole page takes the scroll bar away and moves everything.
    await page.setViewportSize({ width: 1280, height: 3600 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight),
      true,
    );
    const weak = [];
    for (const [look, forced] of [["light"], ["dark"], ["contrast"], ["light", "active"]]) {
      await page.emulateMedia({ forcedColors: forced ?? "none", reducedMotion: "reduce" });
      await page.locator(`#${look}`).click();
      for (const kind of ["white", "black", "busy"]) {
        await page.locator(`#${kind}`).click();
        // Before that the old pictures still stand there.
        await drawn(page);
        await page.evaluate(() =>
          Promise.all(Array.from(document.images, (image) => image.decode().catch(() => {}))),
        );
        const seen = await contrasts(page);
        // Two titles with their lengths, and seven corners.
        assert.deepEqual(
          seen.map(({ words }) => words),
          [TITLE, "1:01:05", FRIENDS, "10:35"].concat([
            "1:01:05",
            "10:35",
            "1:01:05",
            "1:01:05",
            "3 parts",
            "Live",
            "Recording",
          ]),
        );
        for (const { words, apart } of seen)
          if (apart < 4.5) weak.push(`${apart}, ${words}: ${look} ${forced ?? ""} on ${kind}`);
      }
    }
    assert.deepEqual(weak, []);
  },
  async "words that begin with a number keep their order from right to left"({ page, open }) {
    await start({ page, open });
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    const order = () =>
      page.evaluate(() => {
        const wrong = [];
        const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const all = [];
        while (texts.nextNode()) {
          const { data, parentElement } = texts.currentNode;
          const words = data.trim();
          if (!/^\d \w/.test(words) || !parentElement.checkVisibility()) continue;
          if (parentElement.closest(".jsy-sr-only, .jsy-card__body")) continue;
          all.push(words);
          const at = data.indexOf(words);
          const [number, next] = [at, at + 2].map((from) => {
            const letter = document.createRange();
            letter.setStart(texts.currentNode, from);
            letter.setEnd(texts.currentNode, from + 1);
            return letter.getBoundingClientRect();
          });
          // On one line the number comes first, as it was written.
          if (Math.abs(number.top - next.top) < 2 && number.left > next.left) wrong.push(words);
        }
        return { all, wrong };
      });
    const film = [TITLE, "2 of them are level."];
    const queue = ["2 of 2", "7 tides, part b", "7 tides, part a", "7 tides, part b"];
    const event = ["2 hours", "3 boats return"];
    const usual = [...film, FRIENDS, ...film, FRIENDS, ...queue];
    assert.deepEqual(await order(), { all: [...usual, ...event], wrong: [] });
    await turn(page);
    assert.deepEqual(await order(), { all: [...usual, "3 parts", ...event], wrong: [] });
  },
  async "a title leaves the picture when somebody starts the film"({ page, open }) {
    const site = await start({ page, open });
    await turn(page);
    const player = page.locator("#player");
    const title = player.getByRole("heading", { name: /^3 crests/ });
    // The film waits, although it is allowed to start.
    assert.equal(await player.locator("video").count(), 0);
    assert.equal(await title.count(), 1);
    await player.getByRole("button", { name: /^Play 3 crests/ }).press("Enter");
    await is(() => playsAfter(player, 0), true);
    await is(() => focused(player.locator("video")), true);
    assert.equal(await title.count(), 1);
    assert.equal(await page.locator("#player").locator(WORDS).count(), 0);
    assert.equal((await place(page, "#player", "1:01:05")).shared, false);

    const outside = page.locator("#outside");
    const name = outside.getByRole("heading", { name: /^4 friends/ });
    assert.equal(await name.count(), 1);
    assert.equal(site.asked.length, 0, "The other site was asked too early");
    await outside.getByRole("button", { name: /^Play 4 friends/ }).press("Space");
    await is(() => outside.getAttribute("data-jsy-state"), "playing");
    await is(() => focused(outside.locator("iframe")), true);
    assert.equal(await name.count(), 1);
    assert.equal(await outside.locator(WORDS).count(), 0);
    assert.equal((await place(page, "#outside", "10:35")).shared, false);
    // Without the consent the picture is back, and its words with it.
    const always = outside.getByRole("checkbox");
    await always.check();
    await drawn(page);
    await always.uncheck();
    await outside.locator(".jsy-scene").waitFor();
    assert.equal(await name.count(), 1);
    assert.equal(await outside.locator("iframe").count(), 0);
  },
  async "a state goes back into the text when its picture is missing"({ page, open }) {
    await start({ page, open });
    await turn(page);
    const event = page.locator("#event");
    await event.locator(".jsy-live__picture > .jsy-on-picture").waitFor();
    assert.equal(await event.locator(".jsy-live__head > .jsy-live-label").count(), 0);
    await page.locator("#gone").click();
    await event.locator(".jsy-live__head > .jsy-live-label").waitFor();
    assert.equal(await event.locator(".jsy-on-picture").count(), 0);
    await page.locator("#black").click();
    await event.locator(".jsy-live__picture > .jsy-on-picture").waitFor();
  },
};
