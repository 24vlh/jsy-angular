// Pictures of numbers, on /charts: gaps, values below zero, twelve series, long names, a phone.
import assert from "node:assert/strict";
import { cutOff, is, drawn as painted, plain } from "../../runner.mjs";

const part = (page, id) => page.locator(`#${id}`);
const reader = (page, id = "rivers") => part(page, id).getByRole("slider");
/** Presses a button of the page and waits until the picture and its table show the answer. */
async function run(page, id) {
  await page.evaluate((name) => document.getElementById(name).click(), id);
  await painted(page);
}
const heard = (page, id) => async () =>
  plain(await reader(page, id).getAttribute("aria-valuetext"));
const text = async (it) =>
  plain(await it.innerText())
    .replace(/\s+/g, " ")
    .trim();
const names = (page) => async () =>
  (await part(page, "rivers").locator(".jsy-chart__reading li").allInnerTexts()).map((words) =>
    plain(words).split("\n")[0].trim(),
  );

/** Every row of the table with all values. */
async function table(page, id = "rivers") {
  const details = part(page, id).locator("details").last();
  if ((await details.getAttribute("open")) === null) await details.locator("summary").click();
  await details.locator("tbody tr").first().waitFor();
  return details
    .locator("tr")
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.cells].map((cell) => cell.textContent.trim().replaceAll("\u00a0", " ")),
      ),
    );
}

/** The number that a cell means, and null for a gap. */
const number = (cell) => (/^No value/.test(cell) ? null : Number(cell.replace(/[^\d.-]/g, "")));

/** Reads each period with the arrow keys and gives what a screen reader hears. */
async function readAll(page, id, count) {
  await reader(page, id).focus();
  await page.keyboard.press("Home");
  const all = [];
  for (let at = 0; at < count; at += 1) {
    if (at) await page.keyboard.press("ArrowRight");
    // The browser moves the thumb at once. The attribute and the words come with the next drawing.
    await is(async () => Number(await reader(page, id).getAttribute("value")), at);
    all.push(await heard(page, id)());
  }
  return all;
}

/** The height of each bar as a value of the scale, one list for each column. */
const bars = (page, id) =>
  part(page, id).evaluate((chart) => {
    const plot = [...chart.querySelectorAll(".jsy-chart__columns")].at(-1);
    const steps = [...chart.querySelectorAll(".jsy-chart__scale > span")];
    const read = (step) => Number(step.textContent.replaceAll(",", "").replace("−", "-"));
    const box = plot.getBoundingClientRect();
    const [max, min] = [read(steps[0]), read(steps.at(-1))];
    const at = (y) => max - ((y - box.top) / box.height) * (max - min);
    return [...plot.children].map((column) =>
      [...column.children]
        .filter((it) => it.matches(".jsy-chart__bar, .jsy-chart__missing"))
        .map((it) => {
          if (it.matches(".jsy-chart__missing")) return null;
          const { top, bottom } = it.getBoundingClientRect();
          if (top < box.top - 1 || bottom > box.bottom + 1)
            throw new Error(`A bar of series ${it.dataset.jsySeries} leaves the picture`);
          return { series: it.dataset.jsySeries, from: at(bottom), to: at(top) };
        }),
    );
  });

const near = (is, should, words) =>
  assert.ok(Math.abs(is - should) < 0.25, `${words}: ${is} instead of ${should}`);

export const checks = {
  async "every value of a line is read with the keys and is the one of the table"({ page, open }) {
    await open("/charts");
    const [head, ...rows] = await table(page);
    assert.deepEqual([head.length, head[0], rows.length], [13, "Month", 12]);
    const read = await readAll(page, "rivers", 12);
    for (const [at, row] of rows.entries()) {
      const four = head.slice(1, 5).map((name, series) => `${name} ${row[series + 1]}`);
      assert.equal(read[at], `${row[0]}. ${four.join(", ")}`);
    }
    // A gap is called so, and nobody reads it as zero.
    assert.match(read[3], /^April 2025\. .*Douro No value/);
    // The card shows what is heard, and Escape puts it away.
    const card = part(page, "rivers").locator(".jsy-chart__reading");
    assert.match(await text(card), /^December 2025 Tagus \d+ m Douro \d+ m/);
    const opacity = () => card.evaluate((it) => getComputedStyle(it).opacity);
    await is(opacity, "1");
    await page.keyboard.press("Escape");
    await is(opacity, "0");
  },

  async "the points of a line stand where their values are"({ page, open }) {
    await open("/charts");
    const [, ...rows] = await table(page);
    await reader(page).focus();
    await page.keyboard.press("Home");
    for (const [at, row] of rows.entries()) {
      if (at) await page.keyboard.press("ArrowRight");
      await is(async () => (await heard(page)()).startsWith(row[0]), true);
      const points = await part(page, "rivers").evaluate(async (chart) => {
        // The shadow at the edge of a table follows the scroll place and never ends in Firefox.
        const moving = chart
          .getAnimations({ subtree: true })
          .filter((it) => it instanceof CSSTransition);
        await Promise.all(moving.map((it) => it.finished));
        const steps = [...chart.querySelectorAll(".jsy-chart__scale > span")];
        const box = chart.querySelector(".jsy-chart__reader").getBoundingClientRect();
        const max = Number(steps[0].textContent);
        const lines = [...chart.querySelectorAll("svg .jsy-trend__line[d*='L']")].filter(
          (it) => !it.closest(".jsy-legend"),
        );
        return [...chart.querySelectorAll(".jsy-chart__point")].map((point, series) => {
          if (point.hidden) return null;
          const { top, height, left, width } = point.getBoundingClientRect();
          // The line itself runs through the point.
          const place = ((left + width / 2 - box.left) / box.width) * 100;
          const corner = [...lines[series].getAttribute("d").matchAll(/[ML]([\d.]+) ([\d.]+)/g)]
            .map(([, x, y]) => [Number(x), Number(y)])
            .find(([x]) => Math.abs(x - place) < 0.6);
          return {
            place,
            value: (1 - (top + height / 2 - box.top) / box.height) * max,
            line: corner ? (1 - corner[1] / 100) * max : null,
          };
        });
      });
      for (const [series, point] of points.entries()) {
        const value = number(row[series + 1]);
        if (value === null) assert.equal(point, null, `${row[0]}, series ${series}`);
        else {
          near(point.place, (at / (rows.length - 1)) * 100, `Place of ${row[0]}, series ${series}`);
          near(point.value, value, `Point of ${row[0]}, series ${series}`);
          near(point.line, value, `Line in ${row[0]}, series ${series}`);
        }
      }
    }
  },

  async "columns and stacks are as high as the values of the table"({ page, open }) {
    await open("/charts");
    await run(page, "columns");
    let [, ...rows] = await table(page);
    let columns = await bars(page, "rivers");
    assert.equal(columns.length, 12);
    for (const [at, row] of rows.entries())
      for (const [series, bar] of columns[at].entries()) {
        const value = number(row[series + 1]);
        if (value === null) assert.equal(bar, null);
        else near(bar.to - bar.from, value, `${row[0]}, series ${series}`);
      }
    // Twelve series in one stack: five by name, seven together, and the total is still right.
    await run(page, "stacked");
    [, ...rows] = await table(page);
    columns = await bars(page, "rivers");
    for (const [at, row] of rows.entries()) {
      const total = number(row.at(-1));
      const known = row.slice(1, -1).map(number);
      const drawn = columns[at].filter(Boolean);
      if (known.includes(null)) {
        assert.equal(total, null);
        assert.ok(columns[at].includes(null), `${row[0]} shows no gap`);
        continue;
      }
      assert.equal(
        total,
        known.reduce((all, value) => all + value, 0),
      );
      assert.equal(drawn.length, 6);
      near(drawn.at(-1).to, total, `Top of ${row[0]}`);
      assert.equal(drawn.at(-1).series, "rest");
    }
    assert.match(
      (await readAll(page, "rivers", 2))[1],
      /^February 2025\. Total \d+ m\. .*7 others/,
    );
  },

  async "values below zero go the other way"({ page, open }) {
    await open("/charts");
    const [, ...rows] = await table(page, "ships");
    await run(page, "columns");
    let columns = await bars(page, "ships");
    // Each period has an empty place, its two series and another empty place.
    assert.equal(columns.length, 24);
    for (const [at, row] of rows.entries())
      for (const series of [0, 1]) {
        const value = number(row[series + 1].replace("−", "-"));
        const [bar] = columns[at * 4 + 1 + series];
        if (value === null) assert.equal(bar, null);
        else {
          near(bar.from, Math.min(0, value), `${row[0]} from`);
          near(bar.to, Math.max(0, value), `${row[0]} to`);
        }
      }
    await run(page, "stacked");
    columns = await bars(page, "ships");
    near(columns[1].find(({ series }) => series === "2").from, -8, "Lower end of the stack");
    near(columns[1].find(({ series }) => series === "1").to, 4, "Upper end of the stack");
    assert.match(
      (await readAll(page, "ships", 1))[0],
      /^January\. Total 2\. Arrived 6, Left [-−]4$/,
    );
  },

  async "a pointer and a press read the period below them"({ page, open }) {
    await open("/charts");
    const box = await reader(page).boundingBox();
    const at = (share) => [box.x + box.width * share, box.y + box.height / 2];
    // A little beside the middle, which is where two months meet.
    await page.mouse.move(...at(0.55));
    await is(async () => (await heard(page)()).slice(0, 8), "July 202");
    const active = () =>
      part(page, "rivers").locator(".jsy-chart__plot").getAttribute("data-jsy-active");
    assert.equal(await active(), "");
    // Without a press the card leaves with the pointer. Afterwards it stays for the arrow keys.
    await page.mouse.move(box.x, 2);
    await is(active, null);
    await page.mouse.click(...at(0.27));
    await is(async () => (await heard(page)()).slice(0, 5), "April");
    await is(() => reader(page).evaluate((it) => it === document.activeElement), true);
    await page.mouse.move(box.x, 2);
    await page.keyboard.press("ArrowLeft");
    await is(async () => (await heard(page)()).slice(0, 5), "March");
    assert.equal(await active(), "");
    // A month is as wide as its columns, from the first letter of the year to the last one.
    await run(page, "columns");
    await page.mouse.move(...at(0.02));
    await is(async () => (await heard(page)()).slice(0, 7), "January");
    await page.mouse.move(...at(0.99));
    await is(async () => (await heard(page)()).slice(0, 8), "December");
  },

  async "a new month leaves the reader where it is"({ page, open }) {
    await open("/charts");
    assert.match(await heard(page)(), /^December 2025/);
    await run(page, "roll");
    // Nobody reads, so the newest month is the one that counts.
    await is(async () => (await heard(page)()).slice(0, 12), "January 2026");
    await reader(page).focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await is(async () => (await heard(page)()).slice(0, 13), "November 2025");
    const before = await heard(page)();
    await run(page, "roll");
    await is(
      () => part(page, "rivers").locator(".jsy-chart__labels > :last-child").innerText(),
      "Feb",
    );
    assert.equal(await heard(page)(), before);
    // The oldest month left, so the same month is one place further to the front.
    assert.equal(await reader(page).inputValue(), "8");
  },

  async "twelve series wait below the picture, and one that stays keeps its line"({ page, open }) {
    await open("/charts");
    const chart = part(page, "rivers");
    assert.deepEqual(await names(page)(), ["Tagus", "Douro", "Minho", "Sado"]);
    await chart.locator("details").first().locator("summary").click();
    const box = (name) => chart.getByRole("checkbox", { name, exact: true });
    assert.equal(await chart.getByRole("checkbox").count(), 12);
    assert.equal(await box("Lima").isDisabled(), true);
    const line = () =>
      chart
        .getByRole("listitem")
        .filter({ hasText: /^\s*Minho\s*$/ })
        .locator("path")
        .evaluate((it) => [
          it.dataset.jsySeries,
          getComputedStyle(it).stroke,
          it.getAttribute("stroke-dasharray"),
        ]);
    const minho = await line();
    await box("Tagus").uncheck();
    await is(() => box("Lima").isDisabled(), false);
    await box("Lima").check();
    await is(names(page), ["Douro", "Minho", "Sado", "Lima"]);
    assert.deepEqual(await line(), minho);
    // The table still has all of them, and nothing at all is said in words.
    assert.equal((await table(page))[0].length, 13);
    for (const name of ["Douro", "Minho", "Sado", "Lima"]) await box(name).uncheck();
    await is(() => chart.getByText("Nothing is drawn. Choose at least one.").count(), 1);
    await box("Sado").check();
    await is(names(page), ["Sado"]);
  },

  async "lines are told apart without a colour"({ page, open }) {
    await page.emulateMedia({ forcedColors: "active" });
    await open("/charts");
    for (const place of [".jsy-legend", "svg.jsy-chart__lines"]) {
      const looks = await part(page, "rivers")
        .locator(`${place} .jsy-trend__line`)
        .evaluateAll((lines) => lines.map((it) => getComputedStyle(it).strokeDasharray));
      assert.equal(looks.length, 4);
      assert.equal(new Set(looks).size, 4, `${place}: ${looks.join(" | ")}`);
    }
    await page.emulateMedia({ forcedColors: "none" });
    const plainLooks = await part(page, "rivers")
      .locator("svg.jsy-chart__lines .jsy-trend__line")
      .evaluateAll((lines) => lines.map((it) => getComputedStyle(it).strokeDasharray));
    assert.equal(new Set(plainLooks).size, 4, plainLooks.join(" | "));
    // Two rivers with equal values lie on each other. The dashes of the upper one show both.
    const equal = await part(page, "rivers")
      .locator("svg.jsy-chart__lines .jsy-trend__line")
      .evaluateAll((lines) => lines.map((it) => it.getAttribute("d")));
    assert.equal(equal[2], equal[3]);
  },

  async "bars that lie are a table, and both sides of zero compare"({ page, open }) {
    await open("/charts");
    const long = part(page, "lengths");
    const cells = await long
      .getByRole("row")
      .evaluateAll((rows) =>
        rows.map((row) =>
          [...row.cells].map((it) => it.textContent.trim().replaceAll("\u00a0", " ")),
        ),
      );
    assert.deepEqual(cells.slice(0, 2), [
      ["Name", "Value"],
      ["Tagus", "1,007 km"],
    ]);
    assert.deepEqual(cells.at(-2), ["Sado", "No value"]);
    const widths = (id) =>
      part(page, id)
        .locator("tbody td")
        .evaluateAll((all) =>
          all.map((it) => {
            const { width } = getComputedStyle(it, "::before");
            return Math.round(Number.parseFloat(width));
          }),
        );
    const [tagus, douro, guadiana, minho, sado, lima] = await widths("lengths");
    assert.ok(Math.abs(douro / tagus - 897 / 1007) < 0.02, `${douro} of ${tagus}`);
    assert.deepEqual([guadiana, sado, lima], [minho, 0, 0]);
    const change = await widths("change");
    // Douro lost 30 and Tagus won 12, on one scale.
    assert.ok(Math.abs(change[1] / change[2] - 12 / 30) < 0.02, change.join(", "));
    const heads = part(page, "change").getByRole("columnheader");
    assert.deepEqual(await heads.allTextContents(), ["Name", "Less than zero", "Zero or more"]);
    // No number stands below its bar.
    for (const id of ["lengths", "change"]) {
      const lines = await part(page, id)
        .locator("tbody td bdi")
        .evaluateAll((all) => all.map((it) => it.getClientRects().length));
      assert.ok(
        lines.every((count) => count === 1),
        `${id}: ${lines}`,
      );
    }
  },

  async "shares show six parts and the table has each of them"({ page, open }) {
    await open("/charts");
    const disk = part(page, "disk");
    const parts = async () =>
      Promise.all((await disk.locator(".jsy-legend > li").all()).map((it) => text(it)));
    assert.deepEqual(await parts(), [
      "Folder 1 150 GB",
      "Folder 2 90 GB",
      "Folder 3 70 GB",
      "Folder 4 50 GB",
      "Folder 5 30 GB",
      "3 others 22 GB",
      "Free 100 GB",
    ]);
    const widths = await disk
      .locator(".jsy-share > *")
      .evaluateAll((all) => all.map((it) => it.getBoundingClientRect().width));
    assert.ok(Math.abs(widths[0] / widths[1] - 150 / 90) < 0.03, widths.join(", "));
    const rows = await table(page, "disk");
    assert.equal(rows.length, 10);
    assert.deepEqual(rows[1], ["Folder 1", "150 GB", "29%"]);
    assert.deepEqual(rows[8], ["Folder 8", "4 GB", "0.78%"]);
    // One part is unknown, so nobody knows the shares either.
    await run(page, "unknown");
    await is(() => disk.getByText("nobody knows the shares").count(), 1);
    assert.equal(await disk.locator(".jsy-share").count(), 0);
    assert.equal((await table(page, "disk"))[1][2], "No value");
  },

  async "pictures without values say so and lose nobody"({ page, open }) {
    await open("/charts");
    await run(page, "empty");
    for (const id of ["rivers", "lengths", "disk"])
      await is(() => part(page, id).getByText("No values yet").count(), 1, id);
    await run(page, "empty");
    await is(() => reader(page).count(), 1);
    // A thousand days: the table shows a hundred at a time, and the lines stay light.
    await run(page, "many");
    await is(async () => (await heard(page)()).slice(0, 8), "Day 1000");
    const rows = await table(page);
    assert.equal(rows.length, 101);
    const page2 = part(page, "rivers").getByRole("button", { name: /Next/ });
    await page2.click();
    await is(async () => (await table(page))[1][0], "Day 101");
    const labels = await part(page, "rivers")
      .locator(".jsy-chart__labels > span")
      .evaluateAll((all) => all.filter((it) => it.textContent.trim()).length);
    assert.ok(labels > 2 && labels < 25, `${labels} labels`);
  },

  async "a finger reads every picture on a phone"({ page, open }) {
    await page.setViewportSize({ width: 390, height: 844 });
    await open("/charts");
    assert.deepEqual(await cutOff(page), []);
    // The values stand below the picture, where no finger covers them.
    const chart = part(page, "rivers");
    await reader(page).scrollIntoViewIfNeeded();
    const place = await reader(page).boundingBox();
    const card = chart.locator(".jsy-chart__reading");
    assert.ok((await card.boundingBox()).y > place.y + place.height);
    await page.touchscreen.tap(place.x + place.width * 0.46, place.y + 40);
    await is(async () => (await text(card)).slice(0, 9), "June 2025");
    // A touch on the values themselves chooses nothing.
    const { x, y } = await card.boundingBox();
    await page.touchscreen.tap(x + 5, y + 5);
    // Another period would be here after the next drawing.
    await page.waitForTimeout(200);
    assert.equal((await text(card)).slice(0, 9), "June 2025");
    for (const kind of ["columns", "stacked"]) {
      await run(page, kind);
      await is(() => chart.locator(".jsy-chart__bar").first().isVisible(), true);
      assert.deepEqual(await cutOff(page), [], kind);
    }
    // No two labels below the picture touch each other.
    for (const kind of ["lines", "columns"]) {
      await run(page, kind);
      const labels = await chart.locator(".jsy-chart__labels > span").evaluateAll((all) =>
        all
          .filter((it) => it.textContent.trim() && getComputedStyle(it).visibility !== "hidden")
          .map((it) => {
            const range = document.createRange();
            range.selectNodeContents(it);
            const { left, right } = range.getBoundingClientRect();
            return [left, right];
          }),
      );
      assert.ok(labels.length > 2);
      for (let at = 1; at < labels.length; at += 1)
        assert.ok(labels[at][0] > labels[at - 1][1], `${kind}: ${JSON.stringify(labels)}`);
    }
    await table(page);
    assert.deepEqual(await cutOff(page), []);
  },

  async "a picture from right to left keeps the time and turns its words"({ page, open }) {
    await page.addInitScript(() =>
      addEventListener("DOMContentLoaded", () => {
        document.documentElement.dir = "rtl";
      }),
    );
    await open("/charts");
    const [first, second] = (await readAll(page, "rivers", 2)).map((words) => words.slice(0, 8));
    assert.deepEqual([first, second], ["January ", "February"]);
    // Bars begin at the right, and the ones below zero go the other way.
    const change = part(page, "change").locator("tbody tr");
    const sides = await change.evaluateAll((rows) =>
      rows.map((row) => [...row.cells].map((it) => getComputedStyle(it).direction)),
    );
    assert.deepEqual(sides[0], ["rtl", "ltr", "rtl"]);
  },
};
