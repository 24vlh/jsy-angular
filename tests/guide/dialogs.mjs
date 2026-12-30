import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "a changed title asks before it is lost"({ page, example }) {
    const report = example("report-editor");
    const open = button(report, "Edit title");
    const dialog = report.getByRole("dialog", { name: "Edit report title" });
    const field = dialog.getByRole("textbox", { name: "Report title" });
    await open.press("Enter");
    await is(() => focused(field), true);
    await is(() => button(dialog, "Save title").isDisabled(), true);
    await field.fill("Evening observations");
    await page.keyboard.press("Escape");
    await dialog.getByText("You have unsaved changes.").waitFor();
    await button(dialog, "Keep editing").click();
    await is(() => focused(field), true);
    await is(() => field.inputValue(), "Evening observations");
    await button(dialog, "Cancel").click();
    await button(dialog, "Discard changes").click();
    await dialog.waitFor({ state: "hidden" });
    await is(() => report.locator("h3").textContent(), "Harbour observations");
    await is(() => focused(open), true);
  },
  async "a failed save keeps the text and can be repeated"({ page, example }) {
    const report = example("report-editor");
    await button(report, "Edit title").click();
    const dialog = report.getByRole("dialog", { name: "Edit report title" });
    const field = dialog.getByRole("textbox", { name: "Report title" });
    await field.fill("Evening observations");
    // Enter needs a button that can be used, and it can be from the next drawing on.
    await is(() => button(dialog, "Save title").isEnabled(), true);
    await field.press("Enter");
    await dialog.getByText("Saving title…").waitFor();
    await page.keyboard.press("Escape");
    await dialog.getByText("Save failed. Your draft is still here.").waitFor();
    await is(() => field.inputValue(), "Evening observations");
    await button(dialog, "Retry").click();
    await dialog.waitFor({ state: "hidden" });
    await is(() => report.locator("h3").textContent(), "Evening observations");
  },
  async "a question starts on the safe answer and leaves a way back"({ page, example }) {
    const queue = example("clear-queue");
    const clear = button(queue, "Clear queue");
    const dialog = queue.getByRole("dialog", { name: "Clear 3 uploads?" });
    await clear.press("Enter");
    await is(() => focused(button(dialog, "Keep uploads")), true);
    await page.keyboard.press("Enter");
    await is(() => focused(clear), true);
    await clear.click();
    await button(dialog, "Clear uploads").click();
    await queue.getByText("Queue cleared").waitFor();
    // The opener is disabled now, so the focus goes to Undo.
    await is(() => focused(button(queue, "Undo")), true);
    await page.keyboard.press("Enter");
    await is(() => focused(clear), true);
  },
  async "a filter counts only after Apply"({ page, example }) {
    const devices = example("device-filter");
    const open = button(devices, "Filter devices");
    const dialog = devices.getByRole("dialog", { name: "Filter devices" });
    const choice = dialog.getByRole("checkbox", { name: "Show offline devices only" });
    await open.click();
    await choice.check();
    await page.keyboard.press("Escape");
    await is(() => devices.locator("output").textContent(), "3 of 3 devices");
    await open.click();
    await is(() => choice.isChecked(), false);
    await choice.check();
    await button(dialog, "Apply filter").click();
    await is(() => devices.locator("output").textContent(), "1 of 3 devices");
  },
};
