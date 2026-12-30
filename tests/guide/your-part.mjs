import { is } from "../runner.mjs";

export const checks = {
  async "a duty leads to the part that helps with it"({ page }) {
    await page.locator("main").getByRole("link", { name: "Saving a form" }).click();
    await is(() => page.locator("main h1").textContent(), "Saving a form");
  },
};
