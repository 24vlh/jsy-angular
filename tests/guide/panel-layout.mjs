import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const panel = (scope) => scope.locator(".jsy-side-panel:not([hidden])");
const title = (scope) => panel(scope).locator(".jsy-side-panel__title");
const row = (scope, name) =>
  scope.locator(".jsy-record").filter({ has: button(scope.page(), name) });

/** The panel shows this record and has the focus. */
async function shows(scope, name) {
  await is(() => title(scope).textContent(), name);
  await is(() => focused(title(scope)), true, `The focus did not go to ${name}`);
}

export const checks = {
  async "a row opens its details and Escape leads back to it"({ page, example }) {
    const list = example("station-list");
    const north = button(list, "North basin");
    await north.press("Enter");
    await shows(list, "North basin");
    await list.getByText("Water level 1.4 m").waitFor();
    await button(list, "Harbour entrance").click();
    await shows(list, "Harbour entrance");
    await page.keyboard.press("Escape");
    await is(() => panel(list).count(), 0);
    await is(() => focused(button(list, "Harbour entrance")), true);
  },
  async "one button stops a copy, in the panel or in the row"({ example }) {
    const folders = example("folder-copies");
    const photos = button(folders, "Station photos");
    await photos.click();
    await shows(folders, "Station photos");
    await button(panel(folders), "Copy now").click();
    await is(() => focused(button(panel(folders), "Stop copying")), true);
    await is(() => folders.getByRole("button", { name: /^Stop copying/ }).count(), 1);
    await panel(folders).getByText("Copying, 20 %").waitFor();
    await button(panel(folders), "Close").click();
    await is(() => focused(photos), true);
    await button(folders, "Stop copying: Station photos").click();
    await row(folders, "Station photos").getByText("Stopped before the end").waitFor();
  },
  async "Escape closes an open menu before the panel"({ page, example }) {
    const folders = example("folder-copies");
    const more = button(folders, "More for Daily reports");
    await button(folders, "Daily reports").click();
    await shows(folders, "Daily reports");
    await more.press("Enter");
    await folders.getByRole("menuitem", { name: "Show details" }).waitFor();
    await page.keyboard.press("Escape");
    await folders.getByRole("menu").waitFor({ state: "hidden" });
    await is(() => panel(folders).count(), 1);
    await page.keyboard.press("Escape");
    await is(() => panel(folders).count(), 0);
    await is(() => focused(more), true, "The focus left the place where the reader was");
  },
  async "a new folder keeps its name until Cancel"({ page, example }) {
    const folders = example("folder-copies");
    const add = folders.locator(".jsy-list-tools button");
    const name = folders.getByLabel("Name", { exact: true });
    await add.click();
    await shows(folders, "Add folder");
    await name.fill("Tide notes");
    await page.keyboard.press("Escape");
    await is(() => focused(add), true);
    await add.click();
    await is(() => name.inputValue(), "Tide notes");
    await button(panel(folders), "Cancel").click();
    await add.click();
    await is(() => name.inputValue(), "");
    await button(panel(folders), "Add folder").click();
    await is(() => panel(folders).count(), 1, "A folder needs a name");
    await name.fill("Tide notes");
    await name.press("Enter");
    await row(folders, "Tide notes").getByText("Never copied").waitFor();
    await is(() => focused(add), true);
  },
  async "a removed folder leaves the focus at the list"({ example }) {
    const folders = example("folder-copies");
    const dialog = folders.getByRole("dialog", { name: "Remove Gauge settings?" });
    const remove = async (answer) => {
      await button(folders, "More for Gauge settings").click();
      await folders.getByRole("menuitem", { name: "Remove from the list" }).click();
      await button(dialog, answer).click();
      await dialog.waitFor({ state: "hidden" });
    };
    await remove("Keep it");
    await is(() => row(folders, "Gauge settings").count(), 1);
    await remove("Remove folder");
    await is(() => row(folders, "Gauge settings").count(), 0);
    await is(() => focused(folders.getByRole("heading", { name: "Copied folders" })), true);
  },
};

export const phone = {
  async "the panel takes the place of the list and gives it back"({ example }) {
    const folders = example("folder-copies");
    const heading = folders.getByRole("heading", { name: "Copied folders" });
    await button(folders, "Daily reports").tap();
    await shows(folders, "Daily reports");
    await heading.waitFor({ state: "hidden" });
    await button(panel(folders), "Back to the list").tap();
    await heading.waitFor();
    await is(() => focused(button(folders, "Daily reports")), true);
  },
};
