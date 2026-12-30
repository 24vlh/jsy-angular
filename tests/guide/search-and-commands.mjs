import assert from "node:assert/strict";

export const checks = {
  async "a few letters find a station with the keyboard"({ page, example }) {
    const finder = example("station-finder");
    await finder.getByRole("combobox").click();
    await page.keyboard.type("wind");
    await finder.getByRole("option", { name: "Outer pier" }).waitFor();
    await page.keyboard.press("Enter");
    await finder.getByText("Station: Outer pier").waitFor();
    assert.equal(await finder.getByRole("combobox").inputValue(), "", "The words stayed");
  },
  async "a command runs and then has another name"({ page, example }) {
    const desk = example("desk-commands");
    await page.keyboard.press("Alt+k");
    await desk.getByRole("combobox").waitFor();
    await page.keyboard.type("unit");
    await desk.getByRole("option", { name: "Show feet" }).waitFor();
    await page.keyboard.press("Enter");
    await desk.getByText("Heights are in feet.").waitFor();
    await desk.getByRole("button", { name: /^Go to a page/ }).click();
    await desk.getByRole("option", { name: "Show metres" }).waitFor();
  },
  async "Enter shows all results with marked words, and the search comes back"({ page, example }) {
    const library = example("library-search");
    const field = library.getByRole("combobox");
    await field.click();
    await page.keyboard.type("tide");
    await library.getByRole("option", { name: /How to read a tide chart/ }).waitFor();
    await page.keyboard.press("Enter");
    await page.waitForURL("**/search-and-commands?q=tide");
    await library.getByRole("heading", { name: "5 results for “tide”" }).waitFor();
    assert.ok((await library.locator(".jsy-results mark").count()) >= 5);
    await library.getByRole("button", { name: "Clear the search" }).click();
    await library.getByRole("option", { name: "tide", exact: true }).waitFor();
  },
};
