import { is } from "../runner.mjs";

export const checks = {
  async "a choice is still there after a reload and in another tab"({ page, context, example }) {
    const other = await context.newPage();
    await other.goto(page.url());
    await example("dark-reading").getByRole("button", { name: "Dark" }).click();
    const shown = (tab) => () => tab.locator("body").getAttribute("data-jsy-appearance");
    await is(shown(other), "dark");
    await page.reload();
    await is(shown(page), "dark");
    await is(() => example("reader-settings").getByLabel("Appearance").inputValue(), "dark");
    await example("dark-reading").getByRole("button", { name: "As before" }).click();
    await is(() => page.evaluate(() => localStorage.getItem("jsy-angular-guide")), null);
  },
};
