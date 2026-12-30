import { is } from "../../runner.mjs";

// The space before AM and PM is narrow in some browsers.
const said = (page, id) => async () =>
  (await page.locator(id).textContent()).replaceAll(/\s(?=[AP]M)/g, " ").trim();

export const checks = {
  async "a day changes its name at midnight in the zone of the application"({ page, open }) {
    // 23:50 in Helsinki. The browser itself may be anywhere.
    await page.clock.install({ time: new Date("2026-12-21T21:50:00Z") });
    await open("/times");
    await is(said(page, "#backup"), "Backup today at 3:15 AM");
    await is(
      () => page.locator("#backup time").getAttribute("datetime"),
      "2026-12-21T01:15:00.000Z",
    );
    await page.clock.fastForward(11 * 60_000);
    await is(said(page, "#backup"), "Backup yesterday at 3:15 AM");
  },
  async "the zone comes from one place, and a time with its own zone keeps it"({ page, open }) {
    await page.clock.install({ time: new Date("2026-12-21T09:00:00Z") });
    await open("/times");
    await is(said(page, "#own"), "Dec\u00a021,\u00a02026, 1:15 AM");
    await is(said(page, "#backup"), "Backup today at 3:15 AM");
    await page.locator("#move").click();
    await is(said(page, "#backup"), "Backup today at 2:15 PM");
    await is(said(page, "#own"), "Dec\u00a021,\u00a02026, 1:15 AM");
  },
  async "the unit comes from one place"({ page, open }) {
    await open("/times");
    await is(said(page, "#water"), "8°C");
    await page.locator("#move").click();
    await is(said(page, "#water"), "47°F");
  },
  async "nobody knows is said in words"({ page, open }) {
    await open("/times");
    await is(said(page, "#none"), "unknown");
    await is(() => page.locator("#none time").getAttribute("datetime"), null);
    await is(said(page, "#unknown"), "unknown");
    // Only the number holds its word. A longer text may still break.
    await is(said(page, "#count"), "2\u00a0places to visit · 0°C");
  },
  async "a date field names the zone of the application to a reader elsewhere"({ page, open }) {
    await open("/times");
    const here = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
    const field = page.locator("jsy-date-time");
    const note = field.locator('[id$="-zone"]');
    await page.locator("#here").click();
    await is(() => note.count(), 0);
    if (here === "Pacific/Auckland") return;
    await page.locator("#move").click();
    await is(async () => (await note.textContent()).endsWith(`, ${here}`), true);
    await is(async () => (await note.textContent()).includes("Pacific/Auckland"), true);
  },
  async "what somebody typed stays when the page reads itself again"({ page, open }) {
    await open("/times");
    const value = (name) => () => page.getByLabel(name, { exact: true }).inputValue();
    const name = page.getByRole("textbox", { name: "Name" });
    await name.fill("Mine");
    await name.press("Home");
    await page.getByLabel("Drive").selectOption("b");
    // The answer comes from elsewhere, so the focus is still in the field.
    await page.evaluate(() => document.querySelector("#again").click());
    await is(value("Channel"), "16");
    await is(value("Name"), "Mine");
    await is(value("Note"), "Wet");
    await is(value("Drive"), "b");
    await is(
      () => name.evaluate((field) => [field.matches(":focus"), field.selectionStart]),
      [true, 0],
    );
    await page.locator("#other").click();
    await is(value("Name"), "East");
    await is(value("Channel"), "9");
    await is(value("Drive"), "d");
  },
};
