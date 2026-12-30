import assert from "node:assert/strict";
import { cutOff, is, plain } from "../../runner.mjs";

/** Half an hour after midnight in the zone of the page. In the zone of the browser it is still the fifth. */
const NOW = "2027-01-05T22:30:00Z";
const start = async ({ page, open }) => {
  await page.clock.setFixedTime(new Date(NOW));
  await open("/calendar");
};
const text = (page, id) => page.locator(`#${id}`).innerText();
const day = (scope, date) => scope.locator(`[data-day="${date}"]`);
const at = (page) =>
  page.evaluate(() => {
    const { activeElement: here } = document;
    return here.dataset.day ?? here.getAttribute("aria-label") ?? here.innerText.trim() ?? here.id;
  });
const wrong = async (scope) => plain(await scope.locator(".jsy-field__error").allInnerTexts());
const title = async (scope) => plain(await scope.locator(".jsy-calendar__title").innerText());
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const footer = async (scope) =>
  plain(await scope.locator(".jsy-calendar__footer > span").innerText());
const spoken = async (scope) =>
  plain(await scope.locator(".jsy-calendar__footer > output").textContent());
const name = async (scope, date) => plain(await day(scope, date).getAttribute("aria-label"));
/** A person can press a closed day. Playwright waits until it is open, so it has to be told. */
const pressClosed = (locator) => locator.click({ force: true });
const press = async (page, ...keys) => {
  for (const key of keys) await page.keyboard.press(key);
};

export const checks = {
  async "a period across a year is chosen with keys alone"({ page, open }) {
    await start({ page, open });
    const field = page.locator("jsy-period-field");
    await button(field, "Calendar").focus();
    await press(page, "Enter");
    // The calendar opens on today in the zone of the application.
    await is(() => at(page), "2027-01-06");
    await is(() => title(field), "January 2027");
    await is(() => day(field, "2027-01-06").getAttribute("aria-current"), "date");
    await is(() => field.getByRole("dialog").getAttribute("aria-label"), "Choose a period");
    // The week of this language begins on Sunday.
    await press(page, "Home");
    await is(() => at(page), "2027-01-03");
    await press(page, "PageUp", "End");
    await is(() => at(page), "2026-12-05");
    await is(() => title(field), "December 2026");
    // Nothing leads out of the limits.
    await press(page, "Shift+PageUp");
    await is(() => at(page), "2026-12-01");
    await press(page, "PageDown", "PageUp", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown");
    await is(() => at(page), "2026-12-29");
    await press(page, "ArrowLeft");
    await is(() => footer(field), "December 28, 2026: Storm warning");
    await press(page, "Enter");
    await is(() => text(page, "period"), "none");
    await is(() => spoken(field), "Choose the last day");
    await press(page, "ArrowDown");
    await is(() => at(page), "2027-01-04");
    await press(page, "ArrowLeft", "Space");
    await is(() => text(page, "period"), "2026-12-28 2027-01-03");
    await is(() => spoken(field), "December 28, 2026 to January 3, 2027, 7 days");
    await is(() => field.locator('[data-jsy-range~="middle"], [data-jsy-range~="end"]').count(), 3);
    await press(page, "Tab");
    await is(() => at(page), "Done");
    await press(page, "Enter");
    await is(() => at(page), "Calendar");
    await is(() => field.getByRole("dialog").count(), 0);
    await is(
      () => field.locator("input").evaluateAll((inputs) => inputs.map((input) => input.value)),
      ["2026-12-28", "2027-01-03"],
    );
    await is(() => wrong(field), []);
  },
  async "a day that cannot be chosen can be reached and says why"({ page, open }) {
    await start({ page, open });
    const field = page.locator("jsy-date-field");
    const opener = button(field, "Appears on, choose in the calendar");
    await opener.click();
    await is(() => at(page), "2027-01-06");
    await pressClosed(day(field, "2027-01-01"));
    await is(() => footer(field), "January 1, 2027: Choose January 4, 2027 or later.");
    await is(() => text(page, "day"), "none");
    await is(() => field.getByRole("dialog").count(), 1);
    await is(
      () => name(field, "2027-01-01"),
      "Friday, January 1, 2027, Choose January 4, 2027 or later.",
    );
    await is(() => button(field, "Previous month").getAttribute("aria-disabled"), "true");
    await button(field, "Next month").click();
    await is(() => title(field), "February 2027");
    await is(() => button(field, "Next month").getAttribute("aria-disabled"), "true");
    // One press takes the day, closes the panel and leads back.
    await day(field, "2027-02-10").click();
    await is(() => text(page, "day"), "2027-02-10");
    await is(() => field.getByRole("dialog").count(), 0);
    await is(() => at(page), "Appears on, choose in the calendar");

    const period = page.locator("jsy-period-field");
    await button(period, "Calendar").click();
    await day(period, "2027-01-01").hover();
    await is(() => footer(period), "January 1, 2027: The archive is closed.");
    await pressClosed(day(period, "2027-01-01"));
    await is(() => text(page, "period"), "none");
    await is(() => spoken(period), "Choose the first day");
  },
  async "a calendar in a form opens where the browser forgets it"({ page, open }) {
    // Safari 17 and 18.0 leave the button of a popover out when it stands in a form.
    await page.addInitScript(() => {
      let kept;
      addEventListener("click", () => setTimeout(() => kept?.()), true);
      addEventListener("click", ({ target }) => {
        const button = target.closest("form button");
        const panel = button?.popoverTargetElement;
        if (!panel) return;
        button.popoverTargetElement = null;
        kept = () => {
          button.popoverTargetElement = panel;
          kept = undefined;
          window.forgotten = (window.forgotten ?? 0) + 1;
        };
      });
    });
    await start({ page, open });
    const field = page.locator("jsy-period-field");
    const opener = button(field, "Calendar");
    const opened = () => field.locator(":popover-open").count();
    for (const [turn, act] of [() => opener.click(), () => opener.press("Enter")].entries()) {
      await act();
      await is(opened, 1);
      await is(() => at(page), "2027-01-06");
      if (turn) await page.keyboard.press("Escape");
      else await opener.press("Enter");
      await is(opened, 0);
      await is(() => at(page), "Calendar");
    }
    assert.equal(await page.evaluate(() => window.forgotten), 3);
  },
  async "Enter with half a day in a field says what is missing"({ page, open }) {
    // Firefox hears of a part that is not finished, such as the first 0 of a month, only at the end.
    // Chromium 123 fills in the year when both limits lie in it, so a month and a day would be complete.
    for (const [kind, ...keys] of [
      ["date", "0", "1"],
      ["period", "0", "1"],
      ["date", "0"],
      ["period", "0"],
    ]) {
      await start({ page, open });
      const field = page.locator(`jsy-${kind}-field`);
      const first = field.locator("input").first();
      await first.focus();
      // Enter sends the form before anybody leaves the field.
      await press(page, ...keys, "Enter");
      await is(() => text(page, "sent"), "1");
      await is(() => wrong(field), ["Finish the date."]);
      // The person is still there and goes on.
      await is(() => first.evaluate((it) => it === document.activeElement), true);
    }
  },
  async "a typed day works, and half of one and a turned period say so"({ page, open }) {
    await start({ page, open });
    const field = page.locator("jsy-period-field");
    const [first, last] = [field.locator("input").nth(0), field.locator("input").nth(1)];
    await first.fill("2027-01-10");
    // Between its two fields nobody has left the control yet.
    await last.focus();
    await is(() => wrong(field), []);
    await last.fill("2027-01-02");
    await page.locator("#send").focus();
    await is(() => wrong(field), ["The last day comes before the first one."]);
    await is(() => last.getAttribute("aria-invalid"), "true");
    await is(() => first.getAttribute("aria-invalid"), null);
    await is(
      async () =>
        plain(
          await last.evaluate(
            (it) => document.getElementById(it.getAttribute("aria-describedby"))?.innerText,
          ),
        ),
      "The last day comes before the first one.",
    );
    await is(() => text(page, "period"), "none");
    await is(() => last.inputValue(), "2027-01-02");
    await last.fill("2027-01-12");
    await is(() => wrong(field), []);
    await is(() => text(page, "period"), "2027-01-10 2027-01-12");
    await is(
      async () => plain(await field.locator("fieldset > output").innerText()),
      "January 10, 2027 to January 12, 2027, 3 days",
    );
    await last.fill("");
    await is(() => wrong(field), ["Fill in the first and the last day."]);
    await last.fill("2027-05-01");
    await is(() => wrong(field), ["Choose March 31, 2027 or earlier."]);
    // The clocks go forward on this Sunday, so its day has 23 hours.
    await first.fill("2027-03-28");
    await last.fill("2027-03-28");
    await is(() => text(page, "hours"), "23");

    const single = page.locator("jsy-date-field");
    const typed = single.locator("input");
    await typed.focus();
    // A month is no day yet. Each browser calls the field empty.
    await page.keyboard.type("01");
    await page.locator("#send").focus();
    await is(() => wrong(single), ["Finish the date."]);
    await typed.fill("2027-01-01");
    await is(() => wrong(single), ["Choose January 4, 2027 or later."]);
    await typed.fill("2027-01-12");
    await is(() => wrong(single), []);
    // The calendar opens on what was typed.
    await button(single, "Appears on, choose in the calendar").click();
    await is(() => at(page), "2027-01-12");
    await is(() => day(single, "2027-01-12").getAttribute("aria-pressed"), "true");
  },
  async "a ready period counts from today and stays inside the limits"({ page, open }) {
    await start({ page, open });
    const field = page.locator("jsy-period-field");
    await button(field, "Calendar").click();
    const presets = field.getByRole("group", { name: "Ready periods" });
    await button(presets, "Last 7 days").click();
    await is(() => text(page, "period"), "2026-12-31 2027-01-06");
    await is(() => button(presets, "Last 7 days").getAttribute("aria-pressed"), "true");
    await button(presets, "Last month").click();
    await is(() => text(page, "period"), "2026-12-01 2026-12-31");
    await is(() => title(field), "December 2026");
    await is(() => button(presets, "Last 7 days").getAttribute("aria-pressed"), "false");
    await button(presets, "This month").click();
    // The archive is closed on the first day, and the field says it once somebody has left it.
    await is(() => text(page, "period"), "2027-01-01 2027-01-06");
    await page.keyboard.press("Escape");
    await is(() => at(page), "Calendar");
    await page.locator("#send").focus();
    await is(() => wrong(field), ["The archive is closed."]);

    // Three weeks earlier. Nothing is kept from before the first of December.
    await page.clock.setFixedTime(new Date("2026-12-20T09:00:00Z"));
    await open("/calendar");
    await button(field, "Calendar").click();
    await is(() => button(presets, "Last month").isDisabled(), true);
    await button(presets, "Last 30 days").click();
    await is(() => text(page, "period"), "2026-12-01 2026-12-20");
    await is(() => button(presets, "Last 30 days").getAttribute("aria-pressed"), "true");
  },
  async "month, week and direction follow the language"({ page, open }) {
    await start({ page, open });
    const german = page.locator("parts-german");
    await is(() => title(german), "März 2027");
    await is(
      () => german.locator("th").allInnerTexts(),
      ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
    );
    await is(() => german.locator("th").first().getAttribute("aria-label"), "Montag");
    await day(german, "2027-03-16").focus();
    await press(page, "Home");
    await is(() => at(page), "2027-03-15");
    await is(() => name(german, "2027-03-16"), "Dienstag, 16. März 2027");

    const arabic = page.locator("parts-arabic");
    await is(() => day(arabic, "2027-03-16").innerText(), "١٦");
    // The week begins on Saturday, at the right edge.
    await day(arabic, "2027-03-16").focus();
    await press(page, "Home");
    await is(() => at(page), "2027-03-13");
    await press(page, "ArrowLeft");
    await is(() => at(page), "2027-03-14");
    const edge = async (date) => (await day(arabic, date).boundingBox()).x;
    assert.ok((await edge("2027-03-14")) < (await edge("2027-03-13")));
    await press(page, "Enter");
    await is(() => text(page, "arabic"), "2027-03-14");
  },
  async "a finger chooses a period at 390 pixels and nothing is cut off"({ page, open }) {
    await page.setViewportSize({ width: 390, height: 844 });
    await start({ page, open });
    const field = page.locator("jsy-period-field");
    await button(field, "Calendar").tap();
    const panel = field.getByRole("dialog");
    const box = await panel.boundingBox();
    assert.ok(
      box.x >= 0 && box.x + box.width <= 390,
      `The panel goes from ${box.x} to ${box.x + box.width}`,
    );
    await day(field, "2027-01-11").tap();
    await day(field, "2027-01-08").tap();
    await is(() => text(page, "period"), "2027-01-08 2027-01-11");
    const target = await day(field, "2027-01-11").boundingBox();
    assert.ok(
      target.width >= 24 && target.height >= 40,
      `A day is ${target.width} by ${target.height}`,
    );
    await button(field, "Done").tap();
    await is(() => field.getByRole("dialog").count(), 0);
    await is(() => cutOff(page), []);
  },
  async "nobody has left the field while its calendar is open"({ page, open }) {
    await start({ page, open });
    const field = page.locator("jsy-date-field");
    await button(field, "Appears on, choose in the calendar").click();
    // A press on the name of the month takes the focus away and is still inside.
    await field.locator(".jsy-calendar__title").click();
    await page.waitForTimeout(150);
    await is(() => wrong(field), []);
    await page.locator("h1").click();
    await is(() => field.getByRole("dialog").count(), 0);
    await is(() => wrong(field), ["Fill in this field."]);
  },
  async "today moves on at midnight while the calendar is open"({ page, open }) {
    await page.clock.install({ time: new Date("2027-01-05T21:58:00Z") });
    await open("/calendar");
    const field = page.locator("jsy-period-field");
    await button(field, "Calendar").click();
    const today = () =>
      field
        .locator('[aria-current="date"]')
        .evaluateAll((all) => all.map((one) => one.dataset.day));
    await is(today, ["2027-01-05"]);
    await page.clock.runFor(3 * 60_000);
    await is(today, ["2027-01-06"]);
    await button(field, "Today").click();
    await is(() => text(page, "period"), "2027-01-06 2027-01-06");
  },
};
