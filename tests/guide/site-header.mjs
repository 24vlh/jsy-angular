import assert from "node:assert/strict";
import { is } from "../runner.mjs";

export const checks = {
  async "the open page is marked and a section shows its links"({ page, example }) {
    const small = example("harbour-header");
    await small.getByRole("link", { name: "Header" }).waitFor();
    assert.equal(
      await small.getByRole("link", { name: "Header" }).getAttribute("aria-current"),
      "page",
    );
    const site = example("harbour-site");
    await site.locator("summary", { hasText: "Find" }).click();
    await site.getByRole("link", { name: /^Tick rows/ }).waitFor();
    await page.keyboard.press("Escape");
    await site.getByRole("link", { name: /^Tick rows/ }).waitFor({ state: "hidden" });
  },
};

export const phone = {
  async "the menu opens over the page and gives the focus back"({ page, example }) {
    const site = example("harbour-site");
    await site.getByRole("button", { name: "Menu", exact: true }).tap();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await menu.getByRole("link", { name: "Join" }).waitFor();
    await menu.getByRole("button", { name: "Close the menu" }).tap();
    await menu.waitFor({ state: "hidden" });
    await is(async () => page.evaluate(() => document.activeElement.ariaLabel), "Menu");
  },
};
