import { is } from "../runner.mjs";

const tab = (scope, name) => scope.getByRole("tab", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "arrows open the next tab, or only move to it"({ page, example }) {
    const ticket = example("ticket-tabs");
    await tab(ticket, "Details").press("ArrowRight");
    await ticket.getByText(/Assigned to support/).waitFor();
    await is(() => focused(tab(ticket, "History 2")), true);
    const chapters = example("chapter-tabs");
    await tab(chapters, "Pier").press("ArrowRight");
    await is(() => focused(tab(chapters, "Reef")), true);
    await chapters.getByText(/Walking the pier/).waitFor();
    await page.keyboard.press("Enter");
    await chapters.getByText(/Beyond the breakwater/).waitFor();
  },
  async "a tab that closes during a request gives way to the next one"({ page, example }) {
    const station = example("station-views");
    await is(() => tab(station, "Archive").isDisabled(), true);
    await tab(station, "Activity").click();
    await station.getByText("Loading readings…").waitFor();
    await station.getByRole("button", { name: "Close activity" }).press("Enter");
    await is(() => focused(tab(station, "Notes")), true);
    await is(() => tab(station, "Activity").count(), 0);
    // The answer for the closed tab changes nothing.
    await page.waitForTimeout(2500);
    await is(() => tab(station, "Notes").getAttribute("aria-selected"), "true");
    await station.getByRole("button", { name: "Reset tabs" }).click();
    await tab(station, "Activity").click();
    await station.getByText(/Three readings arrived/).waitFor();
  },
  async "the application can keep the current tab"({ example }) {
    const station = example("station-views");
    await station.getByRole("checkbox", { name: "Keep current tab" }).check();
    await tab(station, "Notes").click();
    await station.getByText(/Selection kept/).waitFor();
    await is(() => tab(station, "Overview").getAttribute("aria-selected"), "true");
    await station.getByRole("heading", { name: "North basin" }).waitFor();
  },
  async "vertical tabs use the arrows up and down"({ page, example }) {
    const station = example("station-views");
    await station.getByRole("checkbox", { name: "Vertical tabs" }).check();
    await is(() => station.getByRole("tablist").getAttribute("aria-orientation"), "vertical");
    await tab(station, "Overview").press("ArrowUp");
    await is(() => focused(tab(station, "Notes")), true);
    await page.keyboard.press("ArrowDown");
    await is(() => focused(tab(station, "Overview")), true);
  },
};
