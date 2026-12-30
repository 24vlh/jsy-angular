import assert from "node:assert/strict";
import { is, plain } from "../runner.mjs";

const heard = (chart) => async () =>
  plain(await chart.getByRole("slider").getAttribute("aria-valuetext"));

export const checks = {
  async "two lines are read with the keys, and a gap is called a gap"({ page, example }) {
    const locks = example("lock-passages");
    await locks.getByRole("slider").focus();
    await is(heard(locks), "June. Lower lock 181 boats, Upper lock 140 boats");
    for (let step = 0; step < 3; step += 1) await page.keyboard.press("ArrowLeft");
    await is(heard(locks), "March. Lower lock 78 boats, Upper lock No value");
    await locks.getByText("All values").click();
    await is(
      async () =>
        (
          await locks
            .getByRole("row", { name: /^March/ })
            .getByRole("cell")
            .allTextContents()
        ).map(plain),
      ["78 boats", "No value"],
    );
  },
  async "people choose their ferries and stay at their week"({ page, example }) {
    const ferries = example("ferry-traffic");
    const box = (name) => ferries.getByRole("checkbox", { name });
    await ferries.getByText("Choose what is drawn (4 of 7)").click();
    await is(() => box("Montijo").isDisabled(), true);
    await box("Ajuda").uncheck();
    await box("Montijo").check();
    await ferries.getByRole("slider").focus();
    for (let step = 0; step < 4; step += 1) await page.keyboard.press("ArrowLeft");
    await is(async () => (await heard(ferries)()).startsWith("Week 24. Belém"), true);
    const week = await heard(ferries)();
    assert.match(week, /Montijo \d+$/);
    await ferries.getByRole("button", { name: "Count the next week" }).click();
    await is(() => ferries.locator(".jsy-chart__labels > span").last().textContent(), "29");
    assert.equal(await heard(ferries)(), week);
    // The other way to draw keeps the choice and adds the total.
    await ferries.getByRole("radio", { name: "Stacked" }).check({ force: true });
    await is(async () => /^Week 24\. Total [\d,]+\. /.test(await heard(ferries)()), true);
  },
  async "values below zero, bars and shares have their tables"({ example }) {
    const rain = example("rain-by-station");
    await is(async () => (await rain.getByRole("row").allInnerTexts()).length, 6);
    await rain.getByRole("rowheader", { name: "Faro" }).waitFor();
    assert.equal(await rain.getByRole("cell", { name: "No value" }).count(), 1);
    const disk = example("disk-use");
    await disk.getByText("3 others").waitFor();
    await disk.getByText("All values").click();
    await is(() => disk.getByRole("rowheader").count(), 9);
    const crew = example("crew-changes");
    assert.match(await heard(crew)(), /^2026\. Came 12, Left [-−]4$/);
  },
};
