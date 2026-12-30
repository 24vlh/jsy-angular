import assert from "node:assert/strict";
import { is } from "../runner.mjs";

export const checks = {
  async "one answer counts the other question again"({ example }) {
    // The card is narrow, so the questions are in the drawer.
    const films = example("film-filter");
    await films.getByRole("button", { name: "Filters", exact: true }).click();
    await films.getByRole("checkbox", { name: /^North basin/ }).check();
    await films.getByRole("button", { name: "Show 1 result" }).waitFor();
    await is(async () => films.getByRole("radio", { name: /^2025/ }).isDisabled(), true);
  },
  async "the address keeps the filters and the order"({ page, example }) {
    const library = example("library-filters");
    await library.getByRole("button", { name: /^Kind/ }).click();
    await library.getByRole("checkbox", { name: /^Films/ }).check();
    await page.waitForURL("**/filters?kind=film");
    await page.keyboard.press("Escape");
    await library.getByRole("combobox", { name: "Order" }).selectOption("title");
    await page.waitForURL("**/filters?kind=film&order=title");
    await page.reload();
    await library.getByRole("button", { name: "Remove Films" }).waitFor();
    assert.deepEqual(await library.getByRole("heading", { level: 3 }).allTextContents(), [
      "One day on the steps",
      "Spring tide at South quay",
    ]);
  },
};

export const phone = {
  async "the questions open in a drawer"({ example }) {
    const library = example("library-filters");
    await library.getByRole("button", { name: "Filters", exact: true }).tap();
    const drawer = library.getByRole("dialog", { name: "Filters" });
    await drawer.getByRole("checkbox", { name: /^Reports/ }).check();
    await drawer.getByRole("button", { name: "Show 2 entries" }).tap();
    await drawer.waitFor({ state: "hidden" });
    await library.getByRole("button", { name: "Remove Reports" }).waitFor();
  },
};
