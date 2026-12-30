import { is } from "../runner.mjs";

export const checks = {
  async "a task leads to its page and back to the same row"({ page }) {
    const task = page.getByRole("row", { name: /Read a short explanation in place/ });
    await task.getByRole("link", { name: "A popover" }).press("Enter");
    await is(() => page.locator("main h1").textContent(), "Hints and popovers");
    await page.goBack();
    await is(
      () => task.getByRole("link").evaluate((node) => node === document.activeElement),
      true,
    );
  },
};
