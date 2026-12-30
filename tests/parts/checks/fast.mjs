// Keys that come faster than the page is drawn, as on a computer that is busy with something else.
import { is } from "../../runner.mjs";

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
};
