// A table with fifty thousand rows on /long. Only some of them are in the page, and nobody notices.
import assert from "node:assert/strict";
import { browserName, cutOff, is, LeftOut } from "../../runner.mjs";
import { tooMuch, work } from "../../work.mjs";

const ALL = 50_000;
const box = (page) => page.getByRole("region", { name: "Readings", exact: true });
const drawn = (page) => page.locator("jsy-long-table tbody tr:not([aria-hidden])");
const row = (page, id) =>
  page.locator("jsy-long-table tbody tr", {
    has: page.locator("th", { hasText: new RegExp(`^Station ${id}$`) }),
  });
const tick = (page, id) => row(page, id).locator("input");
const chosen = (page) => async () => Number(await page.locator("#chosen").textContent());
const line = (page) => page.locator("jsy-long-table > .jsy-cluster > strong").textContent();
/** Presses a button of the page without taking the focus away from the table. */
const press = (page, id) => page.evaluate((name) => document.getElementById(name).click(), id);
const focused = (page) => () =>
  page.evaluate(
    () =>
      document.activeElement.closest("tr")?.querySelector("th")?.textContent ??
      document.activeElement.getAttribute("aria-label"),
  );

/** Waits until the table has stopped moving. */
async function still(page) {
  for (let before = -1; ; ) {
    const now = await box(page).evaluate((it) => it.scrollTop);
    if (now === before) return;
    before = now;
    await page.waitForTimeout(80);
  }
}
/** The numbers of the rows that a person can read, and whether something hides between them. */
const read = (page) =>
  page.evaluate(() => {
    const table = document.querySelector("jsy-long-table table");
    const area = table.parentElement;
    // Without the border around it.
    const top = area.getBoundingClientRect().top + area.clientTop;
    const bottom = top + area.clientHeight;
    const head = table.tHead.getBoundingClientRect();
    const from = Math.max(
      0,
      top,
      getComputedStyle(table.tHead).position === "sticky" ? head.bottom : 0,
    );
    const to = Math.min(innerHeight, bottom);
    const reaches = area.scrollHeight > area.clientHeight + 1 ? bottom : to;
    const rows = [...table.tBodies[0].rows]
      .map((row) => ({ row, place: row.getBoundingClientRect() }))
      .filter(({ place }) => place.bottom > from + 1 && place.top < to - 1);
    return {
      // Whatever can be read is covered by rows, from the head to the lower edge.
      full: rows.length > 0 && rows[0].place.top <= from + 1 && rows.at(-1).place.bottom >= to - 1,
      // The last of these rows is not cut.
      ends: rows.length > 0 && rows.at(-1).place.bottom <= to + 1,
      numbers: rows.map(({ row }) => Number(row.getAttribute("aria-rowindex")) - 1),
      // Of a table that scrolls by itself, the line above it counts the rows down to its own edge,
      // also when that edge lies below the window.
      lowest: Math.max(
        ...[...table.tBodies[0].rows]
          .filter((row) => row.getBoundingClientRect().top < reaches - 1)
          .map((row) => Number(row.getAttribute("aria-rowindex")) - 1),
      ),
      names: rows.map(({ row }) => row.querySelector("th")?.textContent ?? "empty"),
    };
  });
/** The rows stand in their order, without a hole and without an empty place. */
async function whole(page) {
  const { full, numbers, names } = await read(page);
  assert.ok(full, `Rows ${numbers} leave a part of the table empty`);
  assert.ok(
    numbers.every((number, at) => !at || number === numbers[at - 1] + 1),
    `A hole between ${numbers}`,
  );
  assert.ok(!names.includes("empty"), `An empty place among ${names}`);
  return numbers;
}
/** Two rows stand whole in the table, so the page is what scrolls. With more this would prove nothing. */
const fits = async (page) =>
  assert.ok(await box(page).evaluate((it) => it.scrollHeight <= it.clientHeight + 1));
const said = (number) => number.toLocaleString("en-US");
const first = (page) => async () => (await read(page)).numbers[0];
const last = (page) => async () => (await read(page)).numbers.at(-1);

const begin = async ({ page, open }) => {
  await open("/long");
  await is(first(page), 1);
};

const ACTIONS = {
  tick: "jsy-long-table tbody input",
  all: "jsy-long-table thead input",
  sort: "jsy-long-table thead th:nth-child(3) button",
  jump: "#return",
};

/** Real times, by hand on a quiet computer: PARTS_TIMES=1. Another program would decide about them. */
const times = {
  async "the time that a table of fifty thousand rows needs for an answer"(tools) {
    const { page } = tools;
    await begin(tools);
    /** From a press until the page has drawn its answer. */
    const answer = (selector) =>
      page.evaluate(
        (name) =>
          new Promise((done) => {
            const from = performance.now();
            document.querySelector(name).click();
            requestAnimationFrame(() =>
              requestAnimationFrame(() =>
                setTimeout(() => done(Math.round(performance.now() - from))),
              ),
            );
          }),
        selector,
      );
    const best = {};
    for (let round = 0; round < 3; round += 1)
      for (const [name, selector] of Object.entries(ACTIONS))
        best[name] = Math.min(best[name] ?? Number.POSITIVE_INFINITY, await answer(selector));
    console.log("   answers in ms with 50,000 rows:", JSON.stringify(best));
    for (const [name, took] of Object.entries(best))
      assert.ok(took <= 200, `${name} took ${took} ms`);
  },
};

export const speed = {
  // The browser does nothing else meanwhile, so no other check runs beside this one.
  async "fifty thousand rows go on paper and leave the page again"(tools) {
    const { page } = tools;
    await begin(tools);
    const took = await page.evaluate(() => {
      const count = () =>
        document.querySelectorAll("jsy-long-table tbody tr:not([aria-hidden])").length;
      const from = performance.now();
      dispatchEvent(new Event("beforeprint"));
      return { ms: Math.round(performance.now() - from), rows: count() };
    });
    console.log("   50,000 rows for the printer in ms:", took.ms);
    assert.equal(took.rows, ALL);
    await page.evaluate(() => dispatchEvent(new Event("afterprint")));
    await is(async () => (await drawn(page).count()) < 150, true);
    await is(first(page), 1);
  },
  async "a table of fifty thousand rows answers at once"(tools) {
    const { page } = tools;
    await begin(tools);
    const press = (selector) =>
      work(page, () => page.evaluate((name) => document.querySelector(name).click(), selector));
    // About 64 rows are drawn. A choice concerns these, another order or place brings 64 others.
    // Each row is read a few times when the order changes, and otherwise only the drawn ones.
    const limits = {
      tick: { changed: 20, read: 1000, styled: 200 },
      all: { changed: 20, read: 200_000, styled: 2500 },
      sort: { changed: 2500, read: 200_000, styled: 2500 },
      jump: { changed: 2500, read: 1000, styled: 2500 },
    };
    for (const [name, selector] of Object.entries(ACTIONS)) {
      const done = await press(selector);
      console.log(`   ${name} with 50,000 rows:`, JSON.stringify(done));
      assert.deepEqual(tooMuch(done, limits[name]), [], name);
    }
    // Two slow versions. The numbers above prove nothing unless these are noticed.
    const { read, styled } = limits.tick;
    await press("#slow");
    const again = await press(ACTIONS.tick);
    assert.ok(tooMuch(again, { read }).length, `Not noticed: ${JSON.stringify(again)}`);
    if (browserName !== "chromium") return;
    await page.addStyleTag({
      content: "tbody:has(input:checked) > tr:nth-last-child(n) * { outline-color: red }",
    });
    const slow = await press(ACTIONS.tick);
    assert.ok(tooMuch(slow, { styled }).length, `Not noticed: ${JSON.stringify(slow)}`);
  },
  ...(process.env.PARTS_TIMES ? times : {}),
};

export const checks = {
  async "a table of fifty thousand rows tells its number and draws few"(tools) {
    const { page } = tools;
    await begin(tools);
    assert.ok((await drawn(page).count()) < 150);
    await whole(page);
    // The words, the number for a screen reader and the rows belong together.
    const [from, to] = [await first(page)(), await last(page)()];
    await is(() => line(page), `Rows ${from} to ${to} of 50,000`);
    const table = page.getByRole("table");
    assert.equal(await table.getAttribute("aria-rowcount"), `${ALL + 1}`);
    assert.equal(await row(page, 7).getAttribute("aria-rowindex"), "8");
    // Everything else in the body says nothing.
    assert.equal(await page.locator("jsy-long-table tbody tr[aria-hidden]").count(), 1);
    assert.deepEqual(await cutOff(page), []);
  },

  async "the table from the server is taken over and then knows its place"({ page, open }) {
    await open("/long");
    await is(() => page.evaluate(() => document.querySelector("main h1").fromServer), true);
    await is(first(page), 1);
    await whole(page);
  },

  async "a table that comes later knows its rows with the first drawing"(tools) {
    const { page } = tools;
    await begin(tools);
    // Read as soon as the table is in the page, before the browser shows it. Nobody sees it empty.
    const early = await page.evaluate(
      () =>
        new Promise((done) => {
          let gone = false;
          const watch = new MutationObserver(() => {
            const table = document.querySelector("jsy-long-table");
            gone ||= !table;
            if (!gone || !table) return;
            watch.disconnect();
            const { offsetHeight } = table.querySelector("table");
            done({ words: table.querySelector("strong").textContent, height: offsetHeight });
          });
          watch.observe(document.body, { childList: true, subtree: true });
          document.querySelector("#again").click();
        }),
    );
    assert.match(early.words, /^Rows 1 to \d+ of 50,000$/);
    await still(page);
    // The place of the rows that are not drawn is known too, or the scroll bar would jump.
    const height = await page.locator("jsy-long-table table").evaluate((it) => it.offsetHeight);
    assert.deepEqual(early, { words: await line(page), height });
  },
  async "End, Home, a jump and Page Down reach every row of a long table"(tools) {
    const { page } = tools;
    await begin(tools);
    await box(page).focus();
    await page.keyboard.press("End");
    await is(last(page), ALL);
    await whole(page);
    await is(async () => (await read(page)).ends, true);
    await is(async () => (await line(page)).endsWith("to 50,000 of 50,000"), true);
    await page.keyboard.press("Home");
    await is(first(page), 1);
    await box(page).evaluate((it) => {
      it.scrollTop = it.scrollHeight / 2;
    });
    await is(async () => Math.abs((await first(page)()) - ALL / 2) < 2500, true);
    // Whoever pulls the bar to its end finds the last row there, whatever height the others have.
    await box(page).evaluate((it) => {
      it.scrollTop = it.scrollHeight;
    });
    await is(last(page), ALL);
    await still(page);
    await is(async () => (await read(page)).ends, true);
    await box(page).evaluate((it) => {
      it.scrollTop = it.scrollHeight / 2;
    });
    await is(async () => Math.abs((await first(page)()) - ALL / 2) < 2500, true);
    await still(page);
    // Each press moves what was the last visible row, by less than a whole page, so nobody misses one.
    const height = await box(page).evaluate((it) => it.clientHeight);
    const top = (number) =>
      row(page, number).evaluate((it) => Math.round(it.getBoundingClientRect().top));
    const start = (await whole(page))[0];
    for (let step = 0; step < 15; step += 1) {
      const lowest = (await whole(page)).at(-1);
      const before = await top(lowest);
      await page.keyboard.press("PageDown");
      await is(async () => before - (await top(lowest)) > height / 4, true);
      await still(page);
      const moved = before - (await top(lowest));
      assert.ok(moved < height, `Row ${lowest} moved by ${moved} of ${height}`);
    }
    const passed = (await whole(page))[0] - start;
    assert.ok(passed > 15 && passed < 150, `${passed} rows in 15 pages`);
    assert.ok((await drawn(page).count()) < 150);
  },

  async "the row with the focus is never taken away from a long table"(tools) {
    const { page } = tools;
    await begin(tools);
    const top = await whole(page);
    assert.equal(top[0], 1);
    await tick(page, 5).focus();
    await box(page).evaluate((it) => {
      it.scrollTop = it.scrollHeight;
    });
    await is(last(page), ALL);
    await whole(page);
    // Whoever pulls the bar to its end reads the last row completely, also when the rows there are high.
    await is(async () => (await read(page)).ends, true);
    assert.equal(await focused(page)(), "Station 5");
    assert.equal(await row(page, 5).getAttribute("aria-rowindex"), "6");
    // The key still belongs to that row, and the table stays where it is.
    await page.keyboard.press("Space");
    await is(chosen(page), 1);
    assert.equal(await last(page)(), ALL);
    assert.equal(await tick(page, 5).isChecked(), true);
    // Back at the top it is the same node in the same place.
    await box(page).evaluate((it) => {
      it.scrollTop = 0;
    });
    await is(first(page), 1);
    assert.deepEqual(await whole(page), top);
    assert.equal(
      await row(page, 5).evaluate(
        (it) => it.previousElementSibling.querySelector("th").textContent,
      ),
      "Station 4",
    );
    assert.equal(await focused(page)(), "Station 5");
  },

  async "sorting takes a person along with the row in which they work"(tools) {
    const { page } = tools;
    await begin(tools);
    await tick(page, 4).focus();
    const place = () => row(page, 4).evaluate((it) => Math.round(it.getBoundingClientRect().top));
    const before = await place();
    await press(page, "turn");
    await press(page, "turn");
    // Now it is the 49,997th row, at the same place in the window.
    await is(() => row(page, 4).getAttribute("aria-rowindex"), `${ALL - 3 + 1}`);
    assert.equal(await focused(page)(), "Station 4");
    await whole(page);
    assert.ok((await read(page)).names.includes("Station 4"));
    await press(page, "turn");
    await is(() => row(page, 4).getAttribute("aria-rowindex"), "5");
    assert.equal(await focused(page)(), "Station 4");
    await is(async () => Math.abs((await place()) - before) < 80, true);
  },

  async "the page stays where it is when most rows leave a table at its end"(tools) {
    const { page } = tools;
    await begin(tools);
    // The page can scroll far, so it would show a wrong move.
    await page.evaluate(() => (document.body.style.paddingBlockEnd = "200vh"));
    await page.evaluate(() => scrollTo(0, 40));
    await box(page).focus();
    await page.keyboard.press("End");
    await is(last(page), ALL);
    await press(page, "end");
    await is(() => line(page), "Rows 1 to 2 of 2");
    await still(page);
    await fits(page);
    assert.equal(await page.evaluate(() => scrollY), 40);
    await press(page, "every");
    await is(async () => (await read(page)).names.includes("Station 49999"), true);
    assert.equal(await page.evaluate(() => scrollY), 40);
  },

  async "a row of a short table stays in its place when all others come back"(tools) {
    const { page } = tools;
    const place = () => row(page, 5000).evaluate((it) => it.getBoundingClientRect().top);
    // Where a row stands beside whole pixels depends on the width. In a narrow window more was lost.
    for (const size of [page.viewportSize(), { width: 900, height: 700 }]) {
      await page.setViewportSize(size);
      await begin(tools);
      await press(page, "some");
      await is(() => line(page), "Rows 1 to 2 of 2");
      await fits(page);
      const before = await place();
      await press(page, "every");
      await is(async () => (await line(page)).endsWith(" of 50,000"), true);
      await row(page, 5000).waitFor();
      await still(page);
      await whole(page);
      // Its place counts, not which row begins the table: a line of the row above it may be in view.
      // A browser moves a list by whole pixels, so a part of one is left.
      const now = await place();
      assert.ok(Math.abs(now - before) < 1, `${size.width} wide: ${now} and not ${before}`);
    }
  },

  async "a heading sorts all rows and shows the first ones"(tools) {
    const { page } = tools;
    await begin(tools);
    await box(page).evaluate((it) => {
      it.scrollTop = it.scrollHeight / 3;
    });
    await is(async () => (await first(page)()) > 10_000, true);
    await page.getByRole("button", { name: "Level" }).click();
    await is(first(page), 1);
    const levels = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("jsy-long-table tbody .jsy-table__number")]
          .slice(0, 20)
          .map(({ textContent }) => Number(textContent)),
      );
    const up = await levels();
    assert.deepEqual(
      up,
      [...up].sort((a, b) => a - b),
    );
    assert.ok(up[0] < 5);
    assert.equal(
      await page.getByRole("columnheader", { name: "Level" }).getAttribute("aria-sort"),
      "ascending",
    );
    await page.getByRole("button", { name: "Level" }).click();
    await is(async () => (await levels())[0] > 49_000, true);
    assert.equal(await first(page)(), 1);
  },

  async "rows that arrive later in another order begin at the top"(tools) {
    const { page } = tools;
    await begin(tools);
    await box(page).evaluate((it) => {
      it.scrollTop = it.scrollHeight / 3;
    });
    await is(async () => (await first(page)()) > 10_000, true);
    const heading = page.getByRole("columnheader", { name: "Station" });
    const seen = await first(page)();
    // The heading says the wish at once. The rows are still the earlier ones and stay where they are.
    await press(page, "later");
    await is(() => heading.getAttribute("aria-sort"), "ascending");
    await still(page);
    assert.equal(await first(page)(), seen);
    await press(page, "arrive");
    await is(first(page), 1);
    await is(async () => (await read(page)).names[0], "Station 1");
  },

  async "a chosen row leaves the columns of a long table as wide as they were"(tools) {
    const { page } = tools;
    await begin(tools);
    const widths = () =>
      page.evaluate(() =>
        [...document.querySelector("jsy-long-table thead tr").cells].map((cell) =>
          Math.round(cell.getBoundingClientRect().width),
        ),
      );
    const before = await widths();
    await tick(page, 4).click();
    await is(chosen(page), 1);
    assert.deepEqual(await widths(), before);
  },

  async "all rows are chosen at once, also those that are not in the page"(tools) {
    const { page } = tools;
    await begin(tools);
    const all = page.locator("jsy-long-table thead input");
    await all.click();
    // One row is closed for the choice.
    await is(chosen(page), ALL - 1);
    await is(() => all.isChecked(), true);
    await box(page).evaluate((it) => {
      it.scrollTop = it.scrollHeight / 2;
    });
    await is(async () => (await first(page)()) > 20_000, true);
    const middle = (await whole(page)).at(-1);
    assert.equal(await tick(page, middle).isChecked(), true);
    await tick(page, middle).click();
    await is(chosen(page), ALL - 2);
    await is(() => all.evaluate((it) => it.indeterminate), true);
    await all.click();
    await all.click();
    await is(chosen(page), 0);
  },

  async "Shift chooses a range across thousands of rows"(tools) {
    const { page } = tools;
    await begin(tools);
    await tick(page, 2).click();
    await box(page).evaluate((it) => {
      it.scrollTop = it.scrollHeight / 2;
    });
    await is(async () => (await first(page)()) > 20_000, true);
    const middle = (await whole(page)).at(-1);
    await tick(page, middle).click({ modifiers: ["Shift"] });
    // From the second row to this one, without the closed third one.
    await is(chosen(page), middle - 2);
  },

  async "the keys lead from box to box and to the last row"(tools) {
    const { page } = tools;
    await begin(tools);
    await tick(page, 2).focus();
    await page.keyboard.press("ArrowDown");
    // The third one is closed.
    await is(focused(page), "Station 4");
    await page.keyboard.press("Control+End");
    await is(focused(page), "Station 50000");
    await is(last(page), ALL);
    await whole(page);
    await page.keyboard.press("ArrowUp");
    await is(focused(page), "Station 49999");
    await page.keyboard.press("Control+Home");
    await is(focused(page), "Station 1");
    await is(first(page), 1);
    for (let step = 0; step < 60; step += 1) await page.keyboard.press("ArrowDown");
    // Sixty steps, and one row was passed over.
    await is(focused(page), "Station 62");
    assert.ok((await read(page)).names.includes("Station 62"));
    await page.keyboard.press("Space");
    await is(chosen(page), 1);
  },

  async "the search of the table finds rows that are not in the page"(tools) {
    const { page } = tools;
    await begin(tools);
    const field = page.getByRole("textbox", { name: "Search the table" });
    const find = page.getByRole("search");
    await field.fill("station 4000");
    // The number can stand in the name or in the level of a row, as in tests/parts/long.ts.
    const hits = Array.from({ length: ALL }, (_, at) => at + 1).filter((number) =>
      `${number} ${(number * 7919) % 50_021}`.includes("4000"),
    );
    const at = (place) => find.getByText(`Match ${place} of ${hits.length}`, { exact: true });
    const readable = (number) => async () => (await read(page)).names.includes(`Station ${number}`);
    await find.getByText(`${hits.length} matches`).waitFor();
    await field.press("Enter");
    await at(1).waitFor();
    await is(readable(hits[0]), true);
    assert.equal(await row(page, hits[0]).getAttribute("aria-current"), "true");
    assert.equal(await row(page, hits[0]).locator("mark").first().textContent(), "Station");
    await field.press("Enter");
    await at(2).waitFor();
    await is(readable(hits[1]), true);
    await whole(page);
    assert.equal(await page.locator("jsy-long-table [aria-current]").count(), 1);
    // The focus stays in the field, so the next key goes on from here.
    await field.press("Shift+Enter");
    await field.press("Shift+Enter");
    await at(hits.length).waitFor();
    await is(readable(hits.at(-1)), true);
    // Another order keeps the row to which somebody went. It has another number now.
    await press(page, "turn");
    await press(page, "turn");
    await at(1).waitFor();
    await find.getByRole("button", { name: "Next match" }).click();
    await is(readable(hits.at(-2)), true);
    await field.fill("nobody wrote this");
    await find.getByText("No match").waitFor();
    await field.press("Escape");
    await is(() => field.inputValue(), "");
    assert.equal(await page.locator("jsy-long-table mark").count(), 0);
  },

  async "what someone reads in a long table stays when rows come and go"(tools) {
    const { page } = tools;
    await begin(tools);
    await box(page).evaluate((it) => {
      it.scrollTop = 3000;
    });
    await is(async () => (await first(page)()) > 20, true);
    await page.waitForTimeout(150);
    const { names } = await read(page);
    const place = (name) =>
      row(page, name.slice(8)).evaluate((it) => Math.round(it.getBoundingClientRect().top));
    const before = await place(names[2]);
    await press(page, "new");
    await is(() => page.getByRole("table").getAttribute("aria-rowcount"), `${ALL + 2}`);
    assert.deepEqual((await read(page)).names.slice(0, 3), names.slice(0, 3));
    assert.ok(Math.abs((await place(names[2])) - before) <= 1);
    // The record in which somebody works is deleted. The table keeps the focus.
    const id = names[2].slice(8);
    await tick(page, id).click();
    await is(chosen(page), 1);
    // The click can have moved the table, because the row was only partly to be seen.
    const start = (await read(page)).names[0];
    assert.notEqual(start, `Station ${id}`);
    await press(page, "drop");
    await is(() => row(page, id).count(), 0);
    assert.equal(await focused(page)(), "Readings");
    await is(async () => (await read(page)).names[0], start);
    // A changed value is drawn in its row.
    await page.keyboard.press("Home");
    await press(page, "change");
    await is(() => row(page, 2).locator(".jsy-table__number").textContent(), "-1");
  },

  async "a long table goes on paper with all its rows"(tools) {
    const { page } = tools;
    await begin(tools);
    await box(page).evaluate((it) => {
      it.scrollTop = 3000;
    });
    await is(async () => (await first(page)()) > 20, true);
    const seen = await first(page)();
    await press(page, "few");
    await is(() => page.getByRole("table").getAttribute("aria-rowcount"), "1001");
    await page.evaluate(() => {
      window.printed = [];
      // The library hears both events before this.
      addEventListener("beforeprint", () => window.printed.push(count()));
      addEventListener("afterprint", () => window.printed.push("done"));
      const count = () =>
        document.querySelectorAll("jsy-long-table tbody tr:not([aria-hidden])").length;
    });
    // Only Chromium prints in a test. The others hear the same two events from a person's browser.
    if (browserName === "chromium") await page.pdf();
    else
      await page.evaluate(() => {
        dispatchEvent(new Event("beforeprint"));
        dispatchEvent(new Event("afterprint"));
      });
    assert.deepEqual(await page.evaluate(() => window.printed), [1000, "done"]);
    await is(async () => (await drawn(page).count()) < 150, true);
    await is(first(page), seen);
  },

  async "a return shows the row that was left"(tools) {
    const { page } = tools;
    await begin(tools);
    await press(page, "return");
    await is(async () => (await read(page)).names.includes("Station 31000"), true);
    await whole(page);
  },

  async "a long table without rows says so"(tools) {
    const { page } = tools;
    await begin(tools);
    await press(page, "none");
    await page.getByText("Nothing was measured.").waitFor();
    await is(() => line(page), "No rows");
    assert.equal(await box(page).count(), 0);
    await press(page, "every");
    await is(first(page), 1);
    await whole(page);
  },

  async "a low window scrolls the page and the long table follows"(tools) {
    const { page } = tools;
    await page.setViewportSize({ width: 900, height: 500 });
    await begin(tools);
    // The table has no scroll bar of its own here.
    assert.ok(await box(page).evaluate((it) => it.scrollHeight <= it.clientHeight + 1));
    await page.evaluate(() =>
      scrollTo({ top: document.body.scrollHeight / 2, behavior: "instant" }),
    );
    await is(async () => (await first(page)()) > 15_000, true);
    await is(async () => (await whole(page)).length > 3, true);
    assert.ok((await drawn(page).count()) < 150);
    await press(page, "return");
    await is(async () => (await read(page)).names.includes("Station 31000"), true);
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await is(first(page), 1);
  },

  async "a browser that goes to the beginning while the rows change comes back"(tools) {
    const { page } = tools;
    await begin(tools);
    // Safari 17 does this when it measures the page between the old rows and the new ones.
    await box(page).evaluate((it) => {
      const remove = Element.prototype.remove;
      let rows = [];
      window.returns = 0;
      Element.prototype.remove = function () {
        if (this.parentElement?.localName === "tbody" && !rows.length)
          rows = [...this.parentElement.children];
        remove.call(this);
        if (!rows.length || rows.some((row) => row.isConnected)) return;
        rows = [];
        it.scrollTop = 0;
        window.returns += 1;
      };
    });
    const jump = (top) => box(page).evaluate((it, to) => (it.scrollTop = to), top);
    for (const [turn, share] of [0.4, 0.8, 0.2].entries()) {
      const top = await box(page).evaluate((it, part) => Math.round(it.scrollHeight * part), share);
      await jump(top);
      await is(() => page.evaluate(() => window.returns), turn + 1);
      await is(async () => Math.abs((await first(page)()) - ALL * share) < ALL / 20, true);
      await whole(page);
      const place = await box(page).evaluate((it) => it.scrollTop);
      assert.ok(Math.abs(place - top) < 100, `${place} and not ${top}`);
    }
    // A person who goes there stays there.
    await jump(0);
    await is(first(page), 1);
    await whole(page);
    assert.equal(await box(page).evaluate((it) => it.scrollTop), 0);
  },

  async "another width or text size leaves the row that someone reads where it is"(tools) {
    const { page } = tools;
    await begin(tools);
    const wide = page.viewportSize();
    const at = async (name, expected) => {
      await is(first(page), expected, name);
      await still(page);
      const numbers = await whole(page);
      assert.equal(numbers[0], expected, name);
      const { lowest } = await read(page);
      await is(() => line(page), `Rows ${said(numbers[0])} to ${said(lowest)} of 50,000`);
    };
    const sizes = async (expected) => {
      await page.setViewportSize({ width: 620, height: wide.height });
      await at("narrower", expected);
      await page.setViewportSize(wide);
      await at("wide again", expected);
      await page.evaluate(() => document.documentElement.style.setProperty("font-size", "150%"));
      await at("larger text", expected);
      await page.evaluate(() => document.documentElement.style.removeProperty("font-size"));
      await at("usual text", expected);
      // Tighter rows leave the box as it is. Only the rows and the head get another height.
      const height = () =>
        drawn(page)
          .nth(1)
          .evaluate((it) => it.offsetHeight);
      const usual = await height();
      await page.evaluate(() => document.body.setAttribute("data-jsy-density", "compact"));
      await is(async () => (await height()) < usual, true);
      await at("tighter rows", expected);
      await page.evaluate(() => document.body.removeAttribute("data-jsy-density"));
      await at("usual rows", expected);
    };
    await press(page, "return");
    await is(async () => (await read(page)).names.includes("Station 31000"), true);
    await still(page);
    // The edge cuts the first row in the middle. With a row that ends at the edge, a part of a pixel decides.
    await box(page).evaluate((it) => {
      const row = [...it.querySelectorAll("tbody tr")].find(
        (one) => one.querySelector("th")?.textContent === "Station 30999",
      );
      const { top, height } = row.getBoundingClientRect();
      const edge = it.querySelector("thead").getBoundingClientRect().bottom;
      it.scrollTop += top + height / 2 - edge;
    });
    await is(first(page), 30_999);
    await still(page);
    await sizes(30_999);
    // At the lower end the rows above it are the ones that get another height.
    await box(page).focus();
    await page.keyboard.press("End");
    await is(last(page), ALL);
    await still(page);
    await sizes(await first(page)());
  },

  async "the line above a long table counts again when a row opens"(tools) {
    const { page } = tools;
    await begin(tools);
    const counts = async () => {
      const numbers = await whole(page);
      await is(() => line(page), `Rows ${numbers[0]} to ${said(numbers.at(-1))} of 50,000`);
      return numbers.length;
    };
    const before = await counts();
    // Nothing scrolls here, and the table gets no new rows.
    const open = (room) =>
      drawn(page)
        .nth(1)
        .evaluate((it, size) => {
          it.cells[1].style.paddingBottom = size;
        }, room);
    await open("8rem");
    assert.ok((await counts()) < before, "The row took no room");
    await open("");
    assert.equal(await counts(), before);
  },
  async "a long table on a phone moves by a finger"(tools) {
    const { page } = tools;
    await begin(tools);
    assert.deepEqual(await cutOff(page), []);
    await whole(page);
    if (browserName === "webkit") throw new LeftOut("no test can scroll by a finger here");
    await tick(page, 2).tap();
    await is(chosen(page), 1);
    await box(page).evaluate((it) => {
      it.scrollTop = 100_000;
    });
    await is(async () => (await first(page)()) > 100, true);
    await whole(page);
    const [, id] = (await read(page)).numbers;
    await tick(page, id).tap();
    await is(chosen(page), 2);
  },
};
