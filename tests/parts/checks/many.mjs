import assert from "node:assert/strict";
import { cutOff, inWindow, is } from "../../runner.mjs";

const phone = { width: 390, height: 844 };
// The test tool needs many seconds to look for a role among thousands of tiles, so these are places.
const grid = (page) => page.locator("jsy-picture-grid > ul");
const boat = (page, number) => grid(page).locator(`> li:nth-child(${number})`);
const link = (page, number) => boat(page, number).locator("a");
const box = (page, number) => boat(page, number).locator("input");
const every = (page) => page.locator("jsy-picture-grid > .jsy-cluster input");
const said = (page) => page.locator("#said").textContent();
/** The number of the boat that has the focus. */
const at = (page) => () =>
  page.evaluate(() => {
    const tile = document.activeElement.closest("li");
    return tile ? [...tile.parentElement.children].indexOf(tile) + 1 : document.activeElement.id;
  });
const columns = (page) =>
  grid(page).evaluate((it) => getComputedStyle(it).gridTemplateColumns.split(" ").length);
const seen = (page, number) => inWindow(boat(page, number));

/** The box for all of them comes first, then one stop for all pictures together. */
const enter = async (page) => {
  await page.locator("#before").focus();
  await page.keyboard.press("Tab");
  await is(() => every(page).evaluate((it) => it === document.activeElement), true);
  await page.keyboard.press("Tab");
};

/**
 * How long a key takes until the page has drawn its answer. The library draws it in the first or the
 * second picture after the key, so a quick answer takes about 30 ms here. The browser's own report
 * comes late on a busy computer, and WebKit has none.
 */
const answer = async (page, key) => {
  await page.evaluate(() => {
    window.answered = new Promise((done) => {
      const hear = ({ key, timeStamp }) => {
        if (key === "Shift" || key === "Control") return;
        removeEventListener("keydown", hear, true);
        const drawn = () => setTimeout(() => done(Math.round(performance.now() - timeStamp)));
        requestAnimationFrame(() => requestAnimationFrame(drawn));
      };
      addEventListener("keydown", hear, true);
    });
  });
  await page.keyboard.press(key);
  return page.evaluate(() => window.answered);
};

export const speed = {
  async "a grid of two thousand answers a key at once"({ page, open }) {
    await open("/many");
    await is(() => grid(page).locator("> li").count(), 2000);
    await link(page, 1).focus();
    // The computer also does other things, so the quickest of three rounds counts. Each round begins
    // without a choice, so the first key also brings the bar.
    const best = {};
    for (let round = 0; round < 3; round += 1) {
      for (const key of ["Shift+ArrowRight", "ArrowRight", "End", "Home", "Space", "Control+a"])
        best[key] = Math.min(best[key] ?? Number.POSITIVE_INFINITY, await answer(page, key));
      await is(() => said(page), "2000 chosen, open none");
      await every(page).click();
      await is(() => said(page), "0 chosen, open none");
      await link(page, 1).focus();
    }
    console.log("   answers in ms with 2,000 pictures:", JSON.stringify(best));
    for (const [key, took] of Object.entries(best))
      assert.ok(took <= 200, `${key} took ${took} ms`);
  },
};

export const checks = {
  async "two thousand pictures are one stop and the arrow keys lead through them"({ page, open }) {
    await open("/many");
    await is(() => grid(page).locator("> li").count(), 2000);
    await is(() => page.getByRole("list", { name: "Boats", exact: true }).count(), 1);
    await is(() => every(page).locator("..").innerText(), "Select all 2,000");
    await is(() => box(page, 3).getAttribute("aria-label"), "Select Boat 3");
    const row = await columns(page);
    assert.ok(row > 2, `only ${row} in a row`);
    await enter(page);
    await is(at(page), 1);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await is(at(page), row + 2);
    // Below means below on the screen, whatever the width of the window.
    const [above, below] = [
      await boat(page, 2).boundingBox(),
      await boat(page, row + 2).boundingBox(),
    ];
    assert.ok(Math.abs(above.x - below.x) < 1 && below.y > above.y);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowLeft");
    await is(at(page), 1);
    await page.keyboard.press("ArrowUp");
    await is(at(page), 1);
    await page.keyboard.press("End");
    await is(at(page), 2000);
    await is(() => seen(page, 2000), true);
    await page.keyboard.press("Tab");
    await is(at(page), "after");
    await page.keyboard.press("Shift+Tab");
    await is(at(page), 2000);
    await page.keyboard.press("Home");
    await is(at(page), 1);
    // One stop for all of them, also from the first one.
    await page.keyboard.press("Tab");
    await is(at(page), "after");
    await is(() => said(page), "0 chosen, open none");
  },
  // The press that the space bar makes does not say in Firefox that Shift was held.
  async "the picture with the focus is in the window after every key, also after quick ones"({
    page,
    open,
  }) {
    await open("/some");
    await link(page, 1).focus();
    for (const [key, times] of [
      ["End", 1],
      ["Home", 1],
      ["ArrowDown", 12],
      ["End", 1],
      ["ArrowUp", 14],
      ["End", 1],
      ["ArrowUp", 20],
      ["ArrowRight", 30],
    ]) {
      for (let i = 0; i < times; i++) {
        await page.keyboard.press(key);
        await page.waitForTimeout(30);
      }
      const place = await at(page)();
      await is(() => seen(page, place), true, `${key}, picture ${place}`);
    }
  },
  async "Shift and Space end a range in pictures, files and lines"({ page, open }) {
    const press = async (...keys) => {
      for (const key of keys) await page.keyboard.press(key);
    };
    await open("/some");
    await link(page, 1).focus();
    await press("Space", "ArrowRight", "ArrowRight", "ArrowRight", "Shift+Space");
    await is(() => said(page), "4 chosen, open none");

    await open("/data");
    const files = page.getByRole("grid", { name: "Files" });
    await files.getByRole("checkbox", { name: "File a" }).focus();
    await press("Space", "ArrowDown", "ArrowDown", "ArrowDown", "Shift+Space");
    // The third one is in use.
    await page.getByText("3 selected", { exact: true }).waitFor();

    await open("/operations");
    const log = page.locator("#log");
    await log.getByRole("checkbox", { name: "Select check Line 100000" }).focus();
    await press("Space", "ArrowUp", "ArrowUp", "ArrowUp", "ArrowUp", "Shift+Space");
    await log.getByRole("button", { name: "Review 5 selected" }).waitFor();
  },
  async "a range of pictures goes across the rows, by pointer and by key"({ page, open }) {
    await open("/some");
    const row = await columns(page);
    await box(page, 2).click();
    await is(() => said(page), "1 chosen, open none");
    await box(page, row + 3).click({ modifiers: ["Shift"] });
    await is(() => said(page), `${row + 2} chosen, open none`);
    await is(() => box(page, row).isChecked(), true);
    await is(() => box(page, row + 4).isChecked(), false);
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await is(() => said(page), "0 chosen, open none");

    await link(page, 1).focus();
    await page.keyboard.press("Space");
    await is(() => said(page), "1 chosen, open none");
    await page.keyboard.press("Shift+ArrowDown");
    await is(() => said(page), `${row + 1} chosen, open none`);
    await page.keyboard.press("Shift+ArrowRight");
    await is(() => said(page), `${row + 2} chosen, open none`);
    await page.keyboard.press("Shift+ArrowUp");
    await is(() => said(page), "2 chosen, open none");
    // Opening leaves the choice alone.
    await page.keyboard.press("Enter");
    await is(() => said(page), "2 chosen, open p2");
    await is(() => link(page, 2).getAttribute("aria-current"), "true");
    await link(page, 9).click();
    await is(() => said(page), "2 chosen, open p9");
    // Everything that is shown, with keys and with one box.
    await page.keyboard.press("Control+a");
    await is(() => said(page), "300 chosen, open p9");
    await is(() => every(page).isChecked(), true);
    await every(page).click();
    await is(() => said(page), "0 chosen, open p9");
    await every(page).click();
    await is(() => said(page), "300 chosen, open p9");
    // The box shows what the application accepted.
    await page.locator("#refuse").click();
    await box(page, 3).click();
    await is(() => said(page), "300 chosen, open p9");
    await is(() => box(page, 3).isChecked(), true);
  },
  async "a picture that fails keeps its place and can still be chosen"({ page, open }) {
    await open("/some");
    await is(() => boat(page, 5).locator(".jsy-media__fallback").innerText(), "Boat 5 at the quay");
    const [good, bad] = [await boat(page, 4).boundingBox(), await boat(page, 5).boundingBox()];
    const sizes = [good.width - bad.width, good.height - bad.height].map(Math.round);
    assert.deepEqual(sizes, [0, 0]);
    await box(page, 5).click();
    await link(page, 5).click();
    await is(() => said(page), "1 chosen, open p5");
  },
  async "a finger chooses and opens pictures at 390 pixels, and nothing covers them"({
    page,
    open,
  }) {
    await page.setViewportSize(phone);
    // A browser in a test can have a finger and still say that something can hover.
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (query) => real(query === "(hover: none)" ? "all" : query);
    });
    const keys = page.getByText("Arrow keys move, Space selects and Enter opens.");
    for (const size of ["small", "standard", "large"]) {
      await open("/some");
      await boat(page, 3).locator("label").waitFor();
      // Without a keyboard nobody needs the words about its keys.
      await is(() => keys.count(), 0);
      if (size !== "standard") await page.locator(`#${size}`).click();
      await is(async () => (await columns(page)) === 1, size === "large");
      await boat(page, 3).locator("label").tap();
      await is(() => said(page), "1 chosen, open none");
      await boat(page, 10).locator("jsy-picture").tap();
      await is(() => said(page), "1 chosen, open p10");
      // A film says how long it takes, beside its name.
      await is(() => boat(page, 10).locator("time").innerText(), "1:12");
      const free = await boat(page, 10)
        .locator("jsy-picture")
        .evaluate((it) => {
          const { left, right, top, bottom } = it.getBoundingClientRect();
          const points = [
            [left + 4, top + 4],
            [right - 4, top + 4],
            [left + 4, bottom - 4],
            [right - 4, bottom - 4],
          ];
          return points.every(([x, y]) => it.contains(document.elementFromPoint(x, y)));
        });
      assert.equal(free, true);
      await is(() => cutOff(page), []);
    }
  },
  async "the place among the pictures and the choice are there after a return"({ page, open }) {
    await open("/some");
    await link(page, 1).focus();
    await page.keyboard.press("End");
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowUp");
    const place = await at(page)();
    await page.locator("#leave").click();
    await is(() => grid(page).count(), 0);
    await page.locator("#back").click();
    await is(() => grid(page).locator("> li").count(), 300);
    await is(() => seen(page, place), true);
    await is(() => said(page), "1 chosen, open none");
    // The page does not take the focus. The first key press inside goes on where the person was.
    await enter(page);
    await is(at(page), place);

    // A search leaves the choice and the place as they are.
    await page.locator("#few").click();
    await is(() => grid(page).locator(".jsy-tile__name").first().innerText(), "Boat 77");
    await page.locator("#every").click();
    // Whoever presses Tab before the page has drawn all of them stands on one that the search found.
    await is(() => grid(page).locator("> li").count(), 300);
    await enter(page);
    await is(at(page), place);
    // The one that has the focus goes away. Its neighbour takes the focus.
    await page.keyboard.press("Enter");
    await is(() => said(page), `1 chosen, open p${place}`);
    await page.locator("#remove").evaluate((it) => it.click());
    await is(() => grid(page).locator("> li").count(), 299);
    await is(at(page), place);
    await is(() => link(page, place).locator(".jsy-tile__name").innerText(), `Boat ${place + 1}`);
  },
};
