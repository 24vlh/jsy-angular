// Searching a log that goes on and saving its lines, on /log.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { called, cutOff, drawn, inWindow, is } from "../../runner.mjs";

const log = (page) => page.locator("jsy-live-log").first();
const field = (page) => page.getByRole("textbox", { name: "Search the log" });
const find = (page) => page.getByRole("search");
const run = (page, id) => page.locator(`#${id}`).click();
const button = (page, name) => log(page).getByRole("button", { name, exact: true });
/** The lines that can be read now, by the number in their time, and where the first one stands. */
const read = (page) =>
  log(page)
    .getByRole("log")
    .evaluate((box) => {
      const area = box.getBoundingClientRect();
      const lines = [...box.querySelectorAll(".jsy-log__entry")].filter((line) => {
        const { top, bottom } = line.getBoundingClientRect();
        return bottom > area.top + 1 && top < area.top + box.clientHeight - 1;
      });
      return {
        numbers: lines.map((line) => Number(line.querySelector("time").textContent.slice(1))),
        top: Math.round(lines[0].getBoundingClientRect().top - area.top),
        current: box.querySelector("[aria-current=true] time")?.textContent,
      };
    });
const total = async (page) => {
  const words = (await find(page).locator("span").last().textContent()).replaceAll(",", "");
  return Number(/of (\d+)|^(\d+) match/.exec(words)?.slice(1).find(Boolean) ?? Number.NaN);
};
/** Presses a button that saves, and gives the file and its text. */
const saved = async (page, press) => {
  const [file] = await Promise.all([page.waitForEvent("download"), press()]);
  return { file, text: await readFile(await file.path(), "utf8") };
};
const rows = (text) => text.split("\n").filter((line) => line && !/^[#\t]/.test(line));

export const checks = {
  async "a search in a log counts while a hundred lines a second arrive"({ page, open }) {
    await open("/log");
    await is(async () => (await read(page)).numbers.at(-1), 1000);
    await field(page).fill("failed");
    // Every fiftieth line failed.
    await is(() => total(page), 20);
    // With four lines more, each new failure is the first of the five lines that arrive together.
    for (let times = 0; times < 4; times += 1) await run(page, "more");
    await run(page, "run");
    // How many lines a second a busy computer can draw is not what this check is about.
    await find(page)
      .getByText(/^(2[3-9]|[3-9]\d) matches$/)
      .waitFor();
    // The log still follows its end, because nobody went to a match yet.
    assert.ok((await read(page)).numbers.at(-1) > 1100);
    await field(page).press("Enter");
    await button(page, "Follow again").waitFor();
    const place = await read(page);
    assert.ok(place.current, "No line is the current one");
    // Two seconds later two hundred lines have come, and the reading place is the same.
    await is(async () => {
      const words = await log(page).locator(".jsy-status").first().textContent();
      return Number(/(\d+) new/.exec(words)?.[1]) > 150;
    }, true);
    assert.deepEqual(await read(page), place);
    // Only the lines of the pause are searched, so the number stands still too.
    const before = await total(page);
    await field(page).press("Enter");
    await field(page).press("Shift+Enter");
    await is(async () => (await read(page)).current, place.current);
    assert.equal(await total(page), before);
    await run(page, "stop");
    await button(page, "Follow again").click();
    await button(page, "Pause").waitFor();
    await is(async () => (await total(page)) > before, true);
    // None was passed over.
    const last = (await read(page)).numbers.at(-1);
    const gone = Math.max(0, last - 2000);
    assert.equal(await total(page), Math.floor(last / 50) - Math.floor(gone / 50));
  },

  async "the next and the previous match come into view, also far away"({ page, open }) {
    await open("/log");
    await field(page).fill("block 5");
    // Every number with a five somewhere: 5, 15, 25 and so on to 995.
    const fives = Array.from({ length: 1000 }, (_, at) => at + 1).filter((it) => /5/.test(`${it}`));
    await is(() => total(page), fives.length);
    await field(page).press("Shift+Enter");
    await is(async () => (await read(page)).current, "L995");
    await field(page).press("Enter");
    // After the last one comes the first.
    await is(async () => (await read(page)).current, "L5");
    await find(page).getByText(`Match 1 of ${fives.length}`).waitFor();
    assert.ok((await read(page)).numbers.includes(5));
    await find(page).getByRole("button", { name: "Next match" }).click();
    await is(async () => (await read(page)).current, "L15");
    const { numbers } = await read(page);
    assert.ok(numbers.includes(15));
    assert.ok(numbers.every((number, at) => !at || number === numbers[at - 1] + 1));
    const marks = log(page).locator("[aria-current=true] mark");
    assert.deepEqual(await marks.allTextContents(), ["5", "Block", "5"]);
    // A filter leaves its own matches. Every third line is a check.
    await run(page, "filter");
    await is(() => total(page), fives.filter((it) => it % 3 === 1).length);
    await field(page).press("Escape");
    await is(() => page.locator("#query").textContent(), "");
    assert.equal(await log(page).locator("mark").count(), 0);
  },

  async "a log stays at its end when the marks of a search break its lines anew"({ page, open }) {
    await page.setViewportSize({ width: 390, height: 600 });
    await open("/log");
    await page.addStyleTag({ content: "mark { display: block; }" });
    const place = () =>
      log(page)
        .getByRole("log")
        .evaluate((box) => [box.scrollHeight, box.scrollHeight - box.clientHeight - box.scrollTop]);
    const [high, left] = await place();
    assert.ok(left <= 1);
    await field(page).fill("block");
    await is(async () => (await place())[0] > high + 100, true);
    await is(async () => (await place())[1] <= 1, true);
    // It still goes along with new lines, so nobody has paused it.
    await button(page, "Pause").waitFor();
  },

  async "a match comes into the window when the log hangs out of it"({ page, open }) {
    await page.setViewportSize({ width: 390, height: 600 });
    await open("/log");
    await field(page).fill("block 5");
    for (const line of ["L5", "L15", "L25"]) {
      await field(page).press("Enter");
      await is(async () => (await read(page)).current, line);
      await is(() => inWindow(log(page).locator("[aria-current=true]")), true);
    }
    await field(page).press("Shift+Enter");
    await is(async () => (await read(page)).current, "L15");
    await is(() => inWindow(log(page).locator("[aria-current=true]")), true);
    // Only the field is on show, and the whole log lies below the window.
    await page.setViewportSize({ width: 390, height: 300 });
    await field(page).evaluate((it) => it.scrollIntoView({ block: "end" }));
    await is(() => inWindow(log(page).locator("[aria-current=true]")), false);
    await field(page).press("Enter");
    await is(async () => (await read(page)).current, "L25");
    await is(() => inWindow(log(page).locator("[aria-current=true]")), true);
  },

  async "the file of a log has every line that is kept, with its zone"({ page, open }) {
    await open("/log");
    const { file, text } = await saved(page, () => button(page, "Save all lines").click());
    called(file, "Harbour gateway_2027-03-28_02-59-50_2027-03-28_04-01-30.txt");
    const lines = rows(text);
    assert.equal(lines.length, 1000);
    assert.equal(lines[0], "2027-03-28T02:59:50.100+02:00\tCheck\tBlock 1 is written");
    // The clock changes between these two.
    assert.ok(lines[98].startsWith("2027-03-28T02:59:59.900+02:00\t"));
    assert.ok(lines[99].startsWith("2027-03-28T04:00:00.000+03:00\t"));
    assert.ok(text.includes("\tBlock 50 failed\n\t\tand came again\n"));
    const head = text.split("\n").filter((line) => line.startsWith("# "));
    assert.deepEqual(head, [
      "# Harbour gateway",
      "# 2027-03-28T02:59:50.100+02:00 to 2027-03-28T04:01:30.000+03:00",
      "# Time zone Europe/Helsinki",
      "# 1,000 lines",
    ]);
  },

  async "a file says which lines are no longer kept and which are on show"({ page, open }) {
    await open("/log");
    // The buffer keeps 2,000 lines and gets more.
    await run(page, "many");
    await run(page, "run");
    const gone = log(page).locator("small");
    await is(async () => (await gone.count()) === 1, true, "No line was dropped yet");
    await button(page, "Pause").click();
    await is(async () => {
      const words = await log(page).locator(".jsy-status").first().textContent();
      return Number(/(\d+) new/.exec(words)?.[1]) > 20;
    }, true);
    await run(page, "stop");
    const dropped = Number(/\d+/.exec(await gone.textContent())[0]);
    const all = await saved(page, () => button(page, "Save all lines").click());
    assert.equal(rows(all.text).length, 2000);
    assert.ok(all.text.includes(`# ${dropped} earlier lines are no longer kept\n`));
    // What came during the pause is in the file too.
    assert.ok(
      rows(all.text)
        .at(-1)
        .endsWith(`Block ${2000 + dropped} is written`) ||
        all.text.includes(`Block ${2000 + dropped} failed`),
    );
    await run(page, "filter");
    const shown = await saved(page, () => button(page, "Save the lines on show").click());
    const checked = rows(shown.text);
    assert.ok(checked.length > 600 && checked.length < 700, `${checked.length} lines`);
    assert.ok(checked.every((line) => line.split("\t")[1] === "Check"));
    assert.ok(shown.text.includes(`# ${checked.length} of 2,000 lines\n`));
  },

  async "a log with times of the application is saved as it is"({ page, open }) {
    await open("/log");
    const steps = page.locator("jsy-live-log").last();
    const { file, text } = await saved(page, () =>
      steps.getByRole("button", { name: "Save all lines" }).click(),
    );
    called(file, "Steps.txt");
    assert.equal(
      text,
      "# Steps\n# Step 1 to Step 2\n# 2 lines\nStep 1\tSetup\tReady\nStep 2\tSetup\tDone\n",
    );
    assert.equal(await steps.getByRole("search").count(), 0);
  },

  async "another log begins without the place of the search before"({ page, open }) {
    await open("/log");
    await field(page).fill("failed");
    await field(page).press("Enter");
    await is(async () => !!(await read(page)).current, true);
    await run(page, "clear");
    await find(page).getByText("No match").waitFor();
    assert.equal(await button(page, "Save all lines").isDisabled(), true);
    await run(page, "more");
    await is(() => log(page).locator(".jsy-log__entry").count(), 1);
    await button(page, "Pause").waitFor();
    // The line with the number of the earlier match is another one here, and nobody went to it.
    await run(page, "many");
    await find(page).getByText("30 matches", { exact: true }).waitFor();
    assert.equal(await log(page).locator("[aria-current]").count(), 0);
  },

  // A browser reports a scroll before the new size of a box, and by then the lines have their new height.
  async "a log keeps its place when it scrolls while the window changes"({ page, open }) {
    await open("/log");
    const box = log(page).getByRole("log");
    const wide = page.viewportSize();
    const widths = [390, wide.width];
    await box.evaluate((node) =>
      addEventListener("resize", () => {
        node.scrollTop -= 1;
        node.dispatchEvent(new Event("scroll"));
      }),
    );
    // Nobody reads, so the newest line stays on show.
    for (const width of widths) {
      await page.setViewportSize({ width, height: wide.height });
      await is(() => box.evaluate((node) => node.clientWidth <= innerWidth), true);
      await drawn(page);
      assert.equal(await button(page, "Pause").count(), 1, `The log stopped at ${width}`);
      const end = (node) => node.scrollHeight - node.clientHeight - node.scrollTop <= 1;
      await is(() => box.evaluate(end), true);
    }
    await button(page, "Pause").click();
    await box.evaluate((node) => {
      node.scrollTop = node.scrollHeight / 2;
    });
    await is(async () => Math.abs((await read(page)).numbers[0] - 500) < 100, true);
    await drawn(page);
    const [first] = (await read(page)).numbers;
    for (const width of widths) {
      await page.setViewportSize({ width, height: wide.height });
      await drawn(page);
      await is(async () => (await read(page)).numbers[0], first);
    }
  },
  async "a log on hold keeps its place on a narrower window"({ page, open }) {
    await open("/log");
    await button(page, "Pause").click();
    await log(page)
      .getByRole("log")
      .evaluate((box) => {
        box.scrollTop = box.scrollHeight / 2;
      });
    await is(async () => Math.abs((await read(page)).numbers[0] - 500) < 100, true);
    const [first] = (await read(page)).numbers;
    const wide = page.viewportSize();
    for (const width of [390, wide.width]) {
      await page.setViewportSize({ width, height: wide.height });
      await is(async () => (await read(page)).numbers[0], first);
      const { numbers } = await read(page);
      assert.ok(numbers.length > 2, `Only ${numbers} at ${width}`);
      assert.ok(numbers.every((number, at) => !at || number === numbers[at - 1] + 1));
    }
  },

  async "a log with a search fits on a phone"({ page, open }) {
    await open("/log");
    await field(page).tap();
    await field(page).fill("failed");
    await find(page).getByRole("button", { name: "Previous match" }).tap();
    await is(async () => (await read(page)).current, "L1000");
    assert.deepEqual(await cutOff(page), []);
  },
};
