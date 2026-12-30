import { is, plain } from "../runner.mjs";

const caption = (chart) => chart.locator("figcaption").textContent();
const has = async (chart, text) => (await caption(chart)).replaceAll(/\s+/g, " ").includes(text);

export const checks = {
  async "the slider reads zero and a gap as two different things"({ page, example }) {
    const chart = example("queue-depth");
    await is(() => has(chart, "Waiting 7 jobs"), true);
    const slider = chart.getByRole("slider", { name: "Show the value at" });
    await slider.focus();
    await page.keyboard.press("Home");
    await is(() => has(chart, "14:00"), true);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await is(() => slider.getAttribute("aria-valuetext"), "14:02 · Waiting 0 jobs");
    await page.keyboard.press("ArrowRight");
    await is(() => slider.getAttribute("aria-valuetext"), "14:03 · Waiting No value");
  },
  async "the table has the same values and chooses a time"({ example }) {
    const chart = example("queue-depth");
    await chart.getByText("All values").click();
    const table = chart.getByRole("table", { name: "Render queue" });
    await is(() => table.getByRole("row").count(), 7);
    await table.getByRole("button", { name: "14:04" }).click();
    await is(() => has(chart, "Waiting 3 jobs"), true);
  },
  async "a growing chart follows the newest reading"({ page, example }) {
    const chart = example("cold-store");
    await is(() => has(chart, "Reading 6"), true);
    await chart.getByRole("button", { name: "Start the probe" }).click();
    await is(() => has(chart, "Reading 7"), true);
    await chart.getByRole("button", { name: "Stop the probe" }).click();
    await chart.getByRole("slider").focus();
    await page.keyboard.press("Home");
    await is(() => has(chart, "Reading 1"), true);
    await chart.getByRole("button", { name: "Start the probe" }).click();
    await page.waitForTimeout(1300);
    await is(() => has(chart, "Reading 1"), true);
    await is(() => chart.getByText("outside this period").count(), 0);
  },
  async "a chosen peak stays until it leaves the period"({ example }) {
    const chart = example("gateway-history");
    await chart.getByRole("button", { name: "Show incoming peak" }).click();
    await is(() => has(chart, "09:08 Incoming 46 Mbit/s"), true);
    const later = chart.getByRole("button", { name: "Later" });
    await later.click();
    await is(() => has(chart, "09:08"), true);
    await later.click();
    await chart.getByText("09:08 is outside this period. You see the newest value.").waitFor();
    await is(() => later.getAttribute("aria-disabled"), "true");
    await chart.getByLabel("Gateway").selectOption("Workshop");
    await is(() => has(chart, "Workshop traffic"), true);
    await is(() => chart.getByText("is outside this period").count(), 0);
  },
  async "a small line has a name only when it needs one"({ example }) {
    const lines = example("load-lines");
    await is(() => lines.getByRole("img").count(), 1);
    await lines.getByRole("img", { name: /^Battery in the last six hours/ }).waitFor();
  },
  async "the days answer first and explain one by one"({ page, example }) {
    const days = example("copy-days");
    await days.getByText("10 of 12 days without a problem.").waitFor();
    const newest = days.getByRole("listitem").last();
    await newest.focus();
    for (let step = 0; step < 7; step += 1) await page.keyboard.press("ArrowLeft");
    await is(
      async () => plain(await page.evaluate(() => document.activeElement.textContent.trim())),
      "May 7 Failed, the disk was full",
    );
  },
};
