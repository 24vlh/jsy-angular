import { is } from "../runner.mjs";

export const checks = {
  async "a page describes itself while it is open"({ page, example }) {
    const head = example("report-head");
    await head.getByRole("button", { name: "North basin in October" }).click();
    await is(async () => (await page.title()).startsWith("North basin in October"), true);
    await is(
      () => page.locator('link[rel="canonical"]').getAttribute("href"),
      "https://example.org/reports/north-october",
    );
    await head.getByRole("button", { name: "Draft for November" }).click();
    await is(() => page.locator('meta[name="robots"][content*="noindex"]').count(), 1);
    await is(() => page.locator('link[rel="canonical"]').count(), 0);
    // Another page takes its own description along when it goes.
    await page
      .locator('a[href="/buttons"]')
      .first()
      .evaluate((node) => node.click());
    await is(() => page.locator("[data-jsy-head]").count(), 0);
  },
  async "focus follows to the new page and returns to the link"({ page }) {
    const link = page.locator("main").getByRole("link", { name: "The start script" });
    await link.press("Enter");
    await is(
      () => page.evaluate(() => document.activeElement.textContent),
      "Display settings that stay",
    );
    await page.goBack();
    await is(() => link.evaluate((node) => node === document.activeElement), true);
  },
};
