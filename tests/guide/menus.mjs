import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const command = (scope, name, role = "menuitem") => scope.getByRole(role, { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "a command runs and the focus returns to the button"({ page, example }) {
    const report = example("export-menu");
    const open = button(report, "Export");
    await open.press("Enter");
    await is(() => focused(command(report, "Spreadsheet")), true);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await report.getByText("notes.txt").waitFor();
    await is(() => focused(open), true);
  },
  async "a menu shows the present order and why one is missing"({ example }) {
    const files = example("sort-menu");
    await button(files, "Sort by").click();
    const date = command(files, "Date", "menuitemradio");
    await is(() => command(files, "Name", "menuitemradio").getAttribute("aria-checked"), "true");
    await files
      .getByRole("menuitemradio", { name: "Size", description: "Sizes are still loading." })
      .waitFor();
    await date.click();
    await files.getByText("Sorted by Date").waitFor();
    await button(files, "Sort by").click();
    await is(() => date.getAttribute("aria-checked"), "true");
  },
  async "a second level opens and closes with the arrows"({ page, example }) {
    const stations = example("station-commands");
    const open = button(stations, "Selection commands");
    const group = command(stations, "Add by status");
    await open.press("ArrowUp");
    await is(() => focused(command(stations, "Clear selection")), true);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowRight");
    await is(() => focused(command(stations, "Online")), true);
    await page.keyboard.press("ArrowLeft");
    await is(() => focused(group), true);
    await page.keyboard.press("Enter");
    await command(stations, "Delayed").click();
    await stations.getByText("1 of 3 selected").waitFor();
    await is(() => stations.getByRole("checkbox", { name: "East channel" }).isChecked(), true);
    await button(stations, "Select all").click();
    await stations.getByText("3 of 3 selected").waitFor();
  },
  async "a command that stops being available keeps the focus and does nothing"({ page, example }) {
    const stations = example("station-commands");
    const latest = command(stations, "Add latest station");
    await stations.getByRole("checkbox", { name: "Refresh while open" }).check();
    await button(stations, "Selection commands").press("Enter");
    await is(() => focused(latest), true);
    await is(() => latest.getAttribute("aria-disabled"), "true");
    await is(() => focused(latest), true);
    await page.keyboard.press("Enter");
    await stations.getByText("0 of 3 selected").waitFor();
    await is(() => latest.isVisible(), true);
    await page.keyboard.press("Escape");
    await is(() => focused(button(stations, "Selection commands")), true);
  },
};
