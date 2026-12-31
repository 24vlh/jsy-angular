// Keys that come faster than the page is drawn, as on a computer that is busy with something else.
import assert from "node:assert/strict";
import { holdDrawing, is } from "../../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });

/**
 * Presses keys in one turn of the page, so nothing is drawn between them. A made-up key does not
 * press a button or tick a box as a real one does, so that is done here.
 */
const burst = (page, keys) =>
  page.evaluate((all) => {
    for (const key of all) {
      const here = document.activeElement;
      const down = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      const free = here.dispatchEvent(down);
      const pressed = key === " " || (key === "Enter" && here.matches("button, a"));
      if (free && pressed) here.click();
    }
  }, keys);

/** Writes words and presses Enter in one turn of the page. */
const enter = (field, words) =>
  field.evaluate((it, value) => {
    it.focus();
    it.value = value;
    it.dispatchEvent(new InputEvent("input", { bubbles: true, data: value }));
    it.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
    );
  }, words);

export const checks = {
  async "a quick key takes the day that the arrows reached"({ page, open }) {
    await open("/calendar");
    const day = (date) => page.locator(`parts-german [data-day="${date}"]`);
    await day("2027-03-16").focus();
    await burst(page, ["ArrowDown", "ArrowRight", "Enter"]);
    await is(() => day("2027-03-24").getAttribute("aria-pressed"), "true");
    await is(() => page.evaluate(() => document.activeElement.dataset.day), "2027-03-24");
    // Over the end of the month the next one is drawn first.
    await burst(page, ["PageDown", "ArrowUp", "Enter"]);
    await is(() => day("2027-04-17").getAttribute("aria-pressed"), "true");
  },

  async "quick keys tick every file and every row they pass"({ page, open }) {
    await open("/data");
    await page.getByRole("checkbox", { name: "File a" }).focus();
    await burst(page, [" ", "ArrowDown", " "]);
    await page.getByText("2 selected", { exact: true }).waitFor();
    await open("/rows");
    await page.locator("#reports tbody input").first().focus();
    await burst(page, [" ", "ArrowDown", " "]);
    await is(() => page.locator("#reports tbody input:checked").count(), 2);
    await is(() => page.locator("#chosen").textContent(), "2");
  },

  async "quick keys choose every picture they pass"({ page, open }) {
    await open("/some");
    const boats = page.locator("jsy-picture-grid > ul > li");
    await is(() => boats.count(), 300);
    await boats.nth(0).locator("a").focus();
    await burst(page, [" ", "ArrowRight", " "]);
    await is(() => page.locator("#said").textContent(), "2 chosen, open none");
    await is(() => boats.locator("input:checked").count(), 2);
  },

  async "quick keys move a line as often as they were pressed"({ page, open }) {
    await open("/data");
    const list = page.getByRole("list", { name: "Stops" });
    const order = async () => (await list.locator("em").allInnerTexts()).slice(4, 8).join(" ");
    await is(order, "stop-5 stop-6 stop-7 stop-8");
    await list.locator('li:nth-child(5) [data-move="down"]').focus();
    await burst(page, ["ArrowDown", "ArrowDown"]);
    await is(order, "stop-6 stop-7 stop-5 stop-8");
    await is(
      () => page.evaluate(() => document.activeElement.closest("li").innerText.includes("stop-5")),
      true,
    );
  },

  async "Enter right after the last letter goes to a match of these words"({ page, open }) {
    const said = (words) => page.getByRole("search").getByText(words).waitFor();
    await open("/long");
    const table = page.getByRole("textbox", { name: "Search the table" });
    await enter(table, "station 4000");
    await said(/^Match 1 of/);
    await is(() => page.locator("jsy-long-table [aria-current=true]").count(), 1);
    await enter(table, "nobody wrote this");
    await said("No match");
    await is(() => page.locator("jsy-long-table [aria-current=true]").count(), 0);
    await open("/log");
    await enter(page.getByRole("textbox", { name: "Search the log" }), "block 5");
    await said(/^Match \d+ of/);
    await is(() => page.locator("jsy-live-log [aria-current=true]").count(), 1);
  },

  async "Tab leaves a row of controls at once and comes back to the same one"({ page, open }) {
    const rows = [
      ["/actions", "[role=tablist][aria-label=Ticket]", "ArrowRight", "ArrowLeft"],
      ["/data", "[role=grid][aria-label=Files]", "ArrowDown", "ArrowUp"],
      ["/editor", "#card [role=toolbar]", "ArrowRight", "ArrowLeft"],
      ["/operations", "jsy-days ol", "ArrowLeft", "ArrowRight"],
      ["/operations", "#trend tbody", "ArrowUp", "ArrowDown"],
      ["/operations", "jsy-live-log .jsy-log__entry", "ArrowUp", "ArrowDown"],
    ];
    const wrong = [];
    for (const [path, row, there, back] of rows) {
      await open(path);
      if (row.includes("tbody")) await page.locator("#trend summary").click();
      const inside = () => page.evaluate((group) => !!document.activeElement.closest(group), row);
      const here = () => page.evaluateHandle(() => document.activeElement);
      const at = (node) => node.evaluate((it) => it === document.activeElement);
      const press = async (key, right) => {
        await page.keyboard.press(key);
        if (!(await right())) wrong.push(`${row}: ${key}`);
      };
      await page.locator(`${row} [tabindex="0"]`).focus();
      const first = await here();
      const goOn = await holdDrawing(page);
      await press(there, async () => (await inside()) && !(await at(first)));
      const second = await here();
      await press("Tab", async () => !(await inside()));
      await press("Shift+Tab", () => at(second));
      await second.evaluate((node) => node.focus());
      await press(back, () => at(first));
      await press("Shift+Tab", async () => !(await inside()));
      await goOn();
    }
    assert.deepEqual(wrong, []);
  },

  async "Enter right after the last letter of the word confirms"({ page, open }) {
    await open("/actions");
    await page.locator("#phrase").click();
    const dialog = page.getByRole("alertdialog");
    await dialog.waitFor();
    await page.keyboard.type("nort");
    const goOn = await holdDrawing(page);
    // Four letters are not the word, so nothing happens.
    await page.keyboard.press("Enter");
    assert.equal(await dialog.isVisible(), true);
    await page.keyboard.type("h");
    await page.keyboard.press("Enter");
    await goOn();
    await is(() => page.locator("#said").textContent(), "phrase true");
  },

  async "a press right after a choice counts"({ page, open }) {
    await open("/media");
    const quiz = page.locator("#quiz");
    await quiz.scrollIntoViewIfNeeded();
    const check = await button(quiz, "Check the answer").boundingBox();
    const goOn = await holdDrawing(page);
    await page.mouse.click(check.x + check.width / 2, check.y + check.height / 2);
    await quiz.getByRole("radio", { name: "This one" }).press("Space");
    await page.mouse.click(check.x + check.width / 2, check.y + check.height / 2);
    await goOn();
    await quiz.getByText("Right", { exact: true }).waitFor();
  },

  async "options that come at both ends at once leave the visible ones in place"({ page, open }) {
    await open("/forms");
    await page.getByRole("combobox", { name: "Parcel" }).focus();
    await page.keyboard.press("ArrowDown");
    const list = page.getByRole("listbox", { name: "Parcel" });
    await list.getByRole("option", { name: "Parcel 2500", exact: true }).waitFor();
    const popup = page.locator(".jsy-combobox__list:popover-open");
    const goOn = await holdDrawing(page);
    const before = await popup.evaluate((it) => {
      const options = () => [...it.querySelectorAll("[role=option]")];
      const count = options().length;
      it.scrollTop = 0;
      it.dispatchEvent(new Event("scroll"));
      it.scrollTop = it.scrollHeight;
      it.dispatchEvent(new Event("scroll"));
      const edge = it.getBoundingClientRect().top;
      const row = options().find((option) => option.getBoundingClientRect().bottom > edge + 1);
      window.seen = row;
      return { count, top: row.getBoundingClientRect().top };
    });
    await goOn();
    const now = () => popup.evaluate((it) => it.querySelectorAll("[role=option]").length);
    await is(async () => (await now()) > before.count, true);
    const top = await page.evaluate(() => window.seen.getBoundingClientRect().top);
    assert.ok(Math.abs(top - before.top) < 2, `${top} and not ${before.top}`);
  },
  async "a panel that the browser does not show yet gets the focus a moment later"({ page, open }) {
    // Chromium does that for one frame when a panel opens again just as its closing ends.
    await page.addInitScript(() => {
      const focus = HTMLElement.prototype.focus;
      const asked = new WeakSet();
      window.refused = 0;
      addEventListener("beforetoggle", ({ target }) => asked.delete(target), true);
      HTMLElement.prototype.focus = function (...how) {
        const panel = this.closest(":popover-open");
        if (!panel || asked.has(panel)) return focus.apply(this, how);
        asked.add(panel);
        window.refused++;
      };
    });
    const at = () => page.evaluate(() => document.activeElement.closest(":popover-open") !== null);
    for (const [path, name] of [
      ["/calendar", "Calendar"],
      ["/actions", "Actions"],
      ["/header", "Search"],
    ]) {
      await open(path);
      const opener = page.getByRole("button", { name, exact: true }).first();
      for (const turn of [1, 2]) {
        await opener.click();
        await is(at, true);
        assert.equal(await page.evaluate(() => window.refused), turn, name);
        await page.keyboard.press("Escape");
        await is(at, false);
      }
    }
  },
};
