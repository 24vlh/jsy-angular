import { is } from "../runner.mjs";

export const checks = {
  async "settings reach their own part of the page only"({ example }) {
    const reading = example("reading-density");
    const chart = example("night-chart").locator("[data-jsy-appearance]");
    await reading.getByRole("combobox").selectOption("compact");
    await reading.locator("[data-jsy-density=compact]").waitFor();
    await example("night-chart").getByRole("button", { name: "Night display" }).click();
    await is(() => chart.getAttribute("data-jsy-appearance"), "light");
    await is(
      () => reading.locator("[data-jsy-appearance]").getAttribute("data-jsy-appearance"),
      "light",
    );
    await reading.getByRole("button", { name: "Reset spacing" }).click();
    await reading.locator("[data-jsy-density=regular]").waitFor();
  },
  async "a change that waits applies only after a yes"({ page, example }) {
    const preview = example("reading-preview");
    const card = preview.locator("article");
    await preview.getByRole("button", { name: "Read more" }).click();
    await preview.getByRole("checkbox", { name: "Confirm changes" }).check();
    await preview.getByLabel("Theme colour").selectOption("violet");
    await preview.getByRole("button", { name: "Cancel" }).click();
    await is(() => card.getAttribute("data-jsy-theme"), "blue");
    await is(() => preview.getByLabel("Theme colour").inputValue(), "blue");
    await preview.getByLabel("Theme colour").selectOption("violet");
    await preview.getByRole("button", { name: "Apply change" }).click();
    await is(() => card.getAttribute("data-jsy-theme"), "violet");
    await preview.getByRole("button", { name: "Show less" }).waitFor();
    await is(() => page.evaluate(() => document.activeElement.type), "checkbox");
  },
};
