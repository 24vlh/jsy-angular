// Who changed what and when, on /activity: a day change, a secret, 500 entries and new ones.
import assert from "node:assert/strict";
import { cutOff, is, plain } from "../../runner.mjs";

const list = (page) => page.locator("jsy-activity");
const entries = (page) => list(page).locator(".jsy-activity__entry");
const entry = (page, words) => entries(page).filter({ hasText: words });
const days = (page) => async () =>
  (await list(page).locator(".jsy-activity__day").allTextContents()).map(plain);
const more = (page) => list(page).getByRole("button", { name: "Show earlier entries" });
const run = (page, id) => page.evaluate((name) => document.getElementById(name).click(), id);
/** The words in one line, because each part of an entry stands on its own. */
const text = async (part) => plain(await part.innerText()).replace(/\s+/g, " ");
/** The first entry that can be read, and how far it is from the upper edge. */
const first = (page) =>
  page.evaluate(() => {
    const rows = [...document.querySelectorAll(".jsy-activity__entry")];
    const row = rows.find((it) => it.getBoundingClientRect().bottom > 1);
    return {
      words: row.querySelector(".jsy-activity__what").textContent.trim(),
      top: Math.round(row.getBoundingClientRect().top),
    };
  });

export const checks = {
  async "a history begins its days in the zone of the application"({ page, open }) {
    await page.clock.setFixedTime(new Date("2026-12-30T09:00:00Z"));
    await open("/activity");
    // Ten past midnight in Helsinki, ten past eleven of the day before in Berlin.
    await is(async () => (await days(page)()).slice(0, 2), ["Today", "Yesterday"]);
    const today = list(page).getByRole("list", { name: "Today" });
    await is(() => today.getByRole("listitem").count(), 1);
    assert.equal(await text(today.locator("time")), "12:10 AM");
    await run(page, "zone");
    await is(async () => (await days(page)())[0], "Yesterday");
    assert.equal(await text(entries(page).first().locator("time")), "11:10 PM");
  },

  async "a history tells who did what and from which value to which"({ page, open }) {
    await open("/activity");
    const settings = entry(page, "changed the settings");
    assert.equal(
      await text(settings.locator(".jsy-activity__what")),
      "Ines Roy changed the settings of North basin, then left",
    );
    assert.equal(await settings.getByRole("link", { name: "North basin" }).count(), 1);
    assert.equal(await settings.locator("del").innerText(), "10 minutes");
    assert.deepEqual(await settings.locator("ins").allInnerTexts(), [
      "5 minutes",
      "Harbour office",
    ]);
    assert.match(await text(settings.locator(".jsy-change")), /Harbour office added/);
    // A program and somebody unknown are called so.
    const program = entry(page, "could not finish");
    assert.match(await text(program), /Night copy \(program\)/);
    assert.match(await text(program), /The disk of the gateway is full\./);
    assert.match(await text(program), /412 of 900 files/);
    assert.match(await text(entry(page, "opened the lid")), /Unknown person/);
    assert.match(await text(entry(page, "opened the lid")), /Old removed/);
    // Three changes wait until somebody opens them, and an empty value has a word.
    const three = entry(page, "moved three values");
    assert.equal(await three.locator("ins").first().isVisible(), false);
    await three.locator("summary").click();
    assert.deepEqual(await three.locator("ins").allInnerTexts(), ["2", "9", "Dry"]);
    assert.equal(await three.locator("del").last().innerText(), "empty");
    // A link inside the sentence stays in the application.
    await page.evaluate(() => {
      window.same = true;
    });
    await settings.getByRole("link", { name: "North basin" }).click();
    await page.getByRole("heading", { name: "Far" }).waitFor();
    assert.equal(await page.evaluate(() => window.same), true);
  },

  async "a secret value is nowhere in the page"({ page, open }) {
    await open("/activity");
    const secret = entry(page, "renewed the access");
    assert.match(await text(secret), /Password changed, not shown/);
    const all = await page.evaluate(() => document.documentElement.outerHTML);
    // The program itself has the words, the page may not.
    assert.doesNotMatch(all, /winter-7|summer-9/);
  },

  async "five hundred entries come in parts and keep the place"({ page, open }) {
    await open("/activity");
    await is(() => entries(page).count(), 25);
    await more(page).focus();
    await page.keyboard.press("Enter");
    await is(() => entries(page).count(), 120);
    // Reading goes on at the first one that came.
    const focused = () =>
      page.evaluate(() =>
        document.activeElement.querySelector(".jsy-activity__what")?.textContent.trim(),
      );
    await is(async () => plain((await focused()) ?? ""), "Tomas Lind wrote line 25");
    for (let count = 215; count < 595; count += 95) {
      await more(page).click();
      await is(() => entries(page).count(), Math.min(500, count));
    }
    // The last part ends the list, and the button goes after the focus did.
    await is(() => more(page).count(), 0);
    assert.match(await focused(), /wrote line 405/);
    assert.equal(await list(page).locator("ol").count(), await list(page).locator("h3").count());
  },

  async "a part that did not arrive leaves the others and can be asked for again"({ page, open }) {
    await open("/activity");
    await run(page, "fail");
    await more(page).click();
    await list(page).getByText("The earlier entries did not arrive.").first().waitFor();
    assert.equal(await entries(page).count(), 25);
    await list(page).getByRole("button", { name: "Try again" }).click();
    await is(() => entries(page).count(), 120);
  },

  async "a new entry leaves the one that somebody reads where it is"({ page, open }) {
    await open("/activity");
    await is(() => entries(page).count(), 25);
    const said = list(page).locator(":scope > output");
    // At the beginning the new one simply comes on top.
    await run(page, "new");
    await is(() => entries(page).count(), 26);
    assert.match(await text(entries(page).first()), /came back 1/);
    await is(() => said.textContent(), "1 new entry");
    assert.equal(await page.evaluate(() => scrollY), 0);
    await page.evaluate(() => scrollTo({ top: 700, behavior: "instant" }));
    await page.waitForTimeout(150);
    const before = await first(page);
    for (let count = 2; count < 6; count += 1) {
      await run(page, "new");
      await is(() => entries(page).count(), 25 + count);
      await page.waitForTimeout(60);
      const now = await first(page);
      assert.equal(now.words, before.words);
      assert.ok(Math.abs(now.top - before.top) <= 1, `From ${before.top} to ${now.top}`);
    }
    // What came on top is no earlier entry: the focus finds the first one that really is.
    await more(page).click();
    await is(() => entries(page).count(), 125);
    assert.match(await page.evaluate(() => document.activeElement.textContent), /wrote line 25/);
  },

  async "a history without entries says so"({ page, open }) {
    await open("/activity");
    await run(page, "none");
    await list(page).getByText("No entries").waitFor();
    assert.equal(await list(page).locator("ol").count(), 0);
  },

  async "a history fits on a phone"({ page, open }) {
    await open("/activity");
    await is(() => entries(page).count(), 25);
    await entry(page, "moved three values").locator("summary").tap();
    assert.deepEqual(await cutOff(page), []);
    await more(page).tap();
    await is(() => entries(page).count(), 120);
    assert.deepEqual(await cutOff(page), []);
  },
};
