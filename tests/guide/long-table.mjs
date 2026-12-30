import { inWindow, is } from "../runner.mjs";

const number = (words) => Number(words.replaceAll(/\D/g, ""));
/** What the table says about the rows that can be read, and about how many there are. */
const seen = async (scope) => {
  const words = await scope.locator("jsy-long-table > .jsy-cluster > strong").innerText();
  const [first, last, total] = words.match(/[\d,]+/g).map(number);
  return { first, last, total };
};

export const checks = {
  async "ten years of high water end with their last day and find one of them"({ page, example }) {
    const tides = example("tide-table");
    const area = tides.getByRole("region", { name: "High water, ten years" });
    await is(async () => (await seen(tides)).total, 3653);
    await area.focus();
    await page.keyboard.press("End");
    await area.getByRole("rowheader", { name: "Dec 31, 2036" }).waitFor();
    await is(async () => (await seen(tides)).last, 3653);
    await tides.getByRole("textbox", { name: "Search" }).fill("24 mar 2030");
    await page.keyboard.press("Enter");
    await is(() => area.locator("[aria-current=true] th").innerText(), "Mar 24, 2030");
    // Only a part of the rows is in the page.
    await is(async () => (await tides.locator("tbody tr").count()) < 200, true);
  },
  async "crossings are searched, chosen over a long way, deleted and brought back"({
    page,
    example,
  }) {
    const log = example("crossing-log");
    const total = async () => (await seen(log)).total;
    const bar = log.getByRole("region", { name: "Selected crossings" });
    await is(total, 20_000);
    const field = log.getByRole("textbox", { name: "Search" });
    await field.fill("bicycle");
    await log.getByText("4,000 matches").waitFor();
    await field.press("Enter");
    await is(() => log.locator("[aria-current=true] mark").allInnerTexts(), ["bicycle"]);
    await field.fill("");
    const area = log.getByRole("region", { name: "Crossings", exact: true });
    await area.focus();
    await page.keyboard.press("Home");
    await log.getByRole("checkbox", { name: "Select Crossing 2", exact: true }).click();
    await area.focus();
    await page.keyboard.press("End");
    await log
      .getByRole("checkbox", { name: "Select Crossing 19999", exact: true })
      .click({ modifiers: ["Shift"] });
    await is(async () => number(await bar.locator("strong").innerText()), 19_998);
    await bar.getByRole("button", { name: "Delete" }).click();
    await is(total, 2);
    await page.getByRole("button", { name: "Undo" }).click();
    await is(total, 20_000);
    // Another order begins at the top again.
    await log.getByRole("button", { name: "Minutes" }).click();
    await is(async () => (await seen(log)).first, 1);
    await is(
      () => log.locator("tbody tr:not([aria-hidden]) td:nth-child(3)").first().innerText(),
      "24",
    );
  },
};

export const phone = {
  async "a long table is read and searched with a finger"({ example }) {
    const log = example("crossing-log");
    const field = log.getByRole("textbox", { name: "Search" });
    await field.tap();
    await field.fill("lighthouse fog");
    await log.getByRole("button", { name: "Next match" }).tap();
    await is(async () => (await log.locator("[aria-current=true] mark").count()) >= 2, true);
    await is(() => inWindow(log.locator("[aria-current=true]")), true);
  },
};
