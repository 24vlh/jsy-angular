import assert from "node:assert/strict";
import { is, plain } from "../runner.mjs";

const entries = (list) => list.locator(".jsy-activity__entry");
const names = (list) => async () =>
  (await list.getByRole("heading").allTextContents()).map((day) => plain(day));

export const checks = {
  async "a history names people, programs and nobody, and keeps a secret"({ example }) {
    const station = example("station-history");
    // Ten to eleven in UTC is ten to midnight in Lisbon in summer, so it is still Thursday.
    await is(names(station), ["Friday, May 14, 2027", "Thursday, May 13, 2027"]);
    const words = plain(await station.innerText()).replace(/\s+/g, " ");
    assert.match(words, /Mara Oduya changed North basin/);
    assert.match(words, /Interval 10 minutes 5 minutes/);
    assert.match(words, /Night copy \(program\) stopped before the end/);
    assert.match(words, /Password changed, not shown/);
    assert.match(words, /Unknown person opened the lid/);
  },
  async "earlier changes come in parts, also after a failure"({ page, example }) {
    const long = example("warning-history");
    const earlier = long.getByRole("button", { name: "Show earlier changes" });
    await is(() => entries(long).count(), 12);
    await earlier.click();
    await is(() => entries(long).count(), 24);
    await long.getByRole("checkbox", { name: "The connection is gone" }).check();
    await earlier.click();
    await long.getByText("The earlier entries did not arrive.").first().waitFor();
    await long.getByRole("checkbox", { name: "The connection is gone" }).uncheck();
    await long.getByRole("button", { name: "Try again" }).click();
    await is(() => entries(long).count(), 36);
    await earlier.click();
    await is(() => entries(long).count(), 48);
    await is(() => long.locator("jsy-load-more").getByRole("button").count(), 0);
    // The focus went to the first entry of the last part.
    await is(
      () => page.evaluate(() => !!document.activeElement.closest(".jsy-activity__entry")),
      true,
    );
  },
  async "somebody else changes something and the place stays"({ page, example }) {
    const long = example("warning-history");
    const middle = entries(long).nth(7);
    await middle.evaluate((it) =>
      scrollBy({ top: it.getBoundingClientRect().top - 90, behavior: "instant" }),
    );
    await page.waitForTimeout(150);
    const node = await middle.elementHandle();
    const before = await node.evaluate((it) => it.getBoundingClientRect().top);
    await long
      .getByRole("button", { name: "Let somebody close the lock" })
      .evaluate((it) => it.click());
    await is(() => entries(long).count(), 13);
    await page.waitForTimeout(100);
    const after = await node.evaluate((it) => it.getBoundingClientRect().top);
    assert.ok(Math.abs(after - before) <= 1, `From ${before} to ${after}`);
    await is(() => long.locator("jsy-activity > output").textContent(), "1 new entry");
  },
};
