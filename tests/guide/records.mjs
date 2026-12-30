import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const names = (scope) => scope.locator("tbody th").allTextContents();

export const checks = {
  async "small tables sort and turn pages"({ example }) {
    const files = example("file-table");
    await is(() => names(files), ["Index", "Cover"]);
    await button(files, "Size (KB)").click();
    await is(() => names(files), ["Cover", "Index"]);
    await is(
      () => files.getByRole("columnheader", { name: "Size (KB)" }).getAttribute("aria-sort"),
      "descending",
    );
    const album = example("page-results");
    await button(album, "Next").click();
    await album.getByText("Cliffs").waitFor();
    await is(() => names(album), ["3", "4"]);
    await album.getByText("3 to 4 of 4").waitFor();
  },
  async "stations can be sorted, turned over and searched"({ example }) {
    const table = example("station-table");
    const search = table.getByRole("searchbox", { name: "Station name" });
    await table.getByText("1 to 4 of 11").waitFor();
    await button(table, "Reports").click();
    await is(() => names(table), ["Breakwater", "North Pier", "East Pier", "South Pier"]);
    await button(table, "Reports").click();
    await is(() => names(table), ["Reef Point", "Long Pier", "Cedar Bay", "Stone Bay"]);
    await button(table, "Next").click();
    await table.getByText("5 to 8 of 11").waitFor();
    await search.fill("pier");
    await search.press("Enter");
    await table.getByText("1 to 4 of 5").waitFor();
    await is(() => names(table), ["Long Pier", "West Pier", "South Pier", "East Pier"]);
    await search.fill("hill");
    await search.press("Enter");
    await table.getByText("No station has “hill” in its name.").waitFor();
    await button(table, "Clear").click();
    await table.getByText("1 to 4 of 11").waitFor();
  },
  async "a slow request can be stopped and leaves the rows"({ example }) {
    const table = example("station-table");
    const before = ["Beacon Bay", "Breakwater", "Cedar Bay", "East Pier"];
    await is(() => names(table), before);
    await table.getByLabel("Next reply").selectOption("slow");
    await button(table, "Next").click();
    await button(table, "Stop").click();
    await button(table, "Stop").waitFor({ state: "detached" });
    await table.getByText("1 to 4 of 11").waitFor();
    await is(() => names(table), before);
  },
  async "a failed request keeps the rows and can be repeated"({ example }) {
    const table = example("station-table");
    await table.getByLabel("Next reply").selectOption("fail");
    await button(table, "Level (m)").click();
    await table.getByText("The list could not be loaded.").waitFor();
    await is(() => names(table).then(([first]) => first), "Beacon Bay");
    await button(table, "Try again").click();
    await is(() => names(table).then(([first]) => first), "North Pier");
    await is(() => table.getByText("The list could not be loaded.").count(), 0);
  },
};
