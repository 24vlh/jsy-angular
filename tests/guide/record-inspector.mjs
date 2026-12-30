import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const box = (scope, name) => scope.getByRole("checkbox", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "reading an entry and choosing it are two things"({ page, example }) {
    const assets = example("asset-list");
    await box(assets, "Cover").focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await assets.getByText("Trailer · Video").waitFor();
    await assets.getByText("0 selected", { exact: true }).waitFor();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Space");
    await assets.getByText("1 selected", { exact: true }).waitFor();
    await button(assets, "Select all shown").click();
    await assets.getByText("3 selected", { exact: true }).waitFor();
    await assets.getByText("Trailer · Video").waitFor();
  },
  async "a filter keeps the choice and says what it hides"({ example }) {
    const desk = example("archive-desk");
    const search = desk.getByRole("searchbox", { name: "Find records" });
    const review = button(desk, "Review selected");
    await is(() => review.getAttribute("aria-disabled"), "true");
    await is(() => box(desk, "Reef survey, R19").isDisabled(), true);
    await box(desk, "Basin log, B24").check();
    await search.fill("pier");
    await desk.getByText("1 selected, 1 not shown").waitFor();
    await box(desk, "Pier survey, P08").check();
    await review.click();
    const dialog = desk.getByRole("dialog", { name: "Review the selected records" });
    await is(() => dialog.getByRole("listitem").count(), 2);
    await is(() => dialog.getByText("Not in the list now").count(), 1);
    await button(dialog, "Close").click();
    await is(() => focused(review), true);
    await button(desk, "Clear those not shown").click();
    await desk.getByText("1 selected", { exact: true }).waitFor();
    // B12 is open and hidden, so the way back leads to the search.
    await button(desk, "Return to the list").click();
    await is(() => focused(search), true);
    await search.fill("");
    await is(() => box(desk, "Basin log, B24").isChecked(), false);
    await button(desk, "Return to the list").click();
    await is(() => desk.evaluate(() => document.activeElement.textContent.includes("B12")), true);
  },
  async "a record that leaves the archive leaves the choice too"({ example }) {
    const desk = example("archive-desk");
    await box(desk, "Basin log, B24").check();
    await box(desk, "Pier survey, P08").check();
    await button(desk, "Refresh records").click();
    await desk.getByText("B24 left the archive.").waitFor();
    await desk.getByText("1 selected", { exact: true }).waitFor();
    await is(() => box(desk, "Pier survey, P08").isChecked(), true);
    await is(() => box(desk, "Basin log, B24").count(), 0);
    await box(desk, "Cove log, C31").waitFor();
  },
};
