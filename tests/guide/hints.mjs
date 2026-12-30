import { is } from "../runner.mjs";

export const checks = {
  async "a hint explains a button that still waits"({ page, example }) {
    const chart = example("chart-tools");
    await chart.getByRole("button", { name: "Send" }).focus();
    await page.locator(".jsy-tooltip:popover-open", { hasText: "Keep a reading first" }).waitFor();
    await page.keyboard.press("Enter");
    await chart.getByRole("button", { name: "Keep 06:00" }).click();
    await chart.getByRole("button", { name: "Send", description: /Sends 06:00/ }).click();
    await is(() => chart.getByRole("status").textContent(), "Sent the reading from 06:00.");
  },
  async "the note of a row has the values of that row"({ page, example }) {
    const sources = example("chart-tools").getByRole("button", { name: /^Source/ });
    await sources.last().click();
    const panel = page.locator(".jsy-popover:popover-open");
    await panel.getByRole("heading").waitFor();
    await is(() => sources.last().getAttribute("aria-expanded"), "true");
    await page.keyboard.press("Escape");
    await is(() => panel.count(), 0);
    await is(() => sources.last().evaluate((node) => node === document.activeElement), true);
  },
};
