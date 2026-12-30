import { is } from "../runner.mjs";

async function open(page, part) {
  await part.getByRole("button", { name: "Change the schedule" }).click();
  const dialog = page.getByRole("dialog", { name: "Change the schedule" });
  await dialog.waitFor();
  return dialog;
}
const confirm = (dialog) => dialog.getByRole("button", { name: "Change it", exact: true });

export const checks = {
  async "nothing changes before the approval"({ page, example }) {
    const digest = example("digest-review");
    const opener = digest.getByRole("button", { name: "Review the change" });
    const dialog = page.getByRole("dialog", { name: "Review the change" });
    await opener.click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await is(() => digest.locator("output").textContent(), "The digest goes out every week.");
    await is(() => opener.evaluate((node) => node === document.activeElement), true);
    await opener.click();
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await is(() => digest.locator("output").textContent(), "The digest goes out every day.");
  },
  async "a change by someone else stops the approval"({ page, example }) {
    const part = example("report-schedule");
    const dialog = await open(page, part);
    await dialog.getByLabel("Type Harbour to continue").fill("harbour");
    await is(() => confirm(dialog).isDisabled(), true);
    await dialog.getByLabel("Type Harbour to continue").fill("Harbour");
    await is(() => confirm(dialog).isDisabled(), false);
    await dialog.getByRole("button", { name: "Let someone else change it now" }).click();
    await dialog.getByRole("alert").getByText("The facts changed").waitFor();
    await is(() => confirm(dialog).isDisabled(), true);
    await page.keyboard.press("Escape");
    await part.getByText("Harbour reports go out every week.").waitFor();
  },
  async "a refusal leaves the way open for another try"({ page, example }) {
    const part = example("report-schedule");
    await part.getByLabel("The server").selectOption("refuses");
    let dialog = await open(page, part);
    await dialog.getByLabel("Type Harbour to continue").fill("Harbour");
    await confirm(dialog).click();
    await part.getByText("The server refused. Nothing changed.").waitFor();
    await part.getByLabel("The server").selectOption("applies");
    dialog = await open(page, part);
    await dialog.getByLabel("Type Harbour to continue").fill("Harbour");
    // Enter needs a button that can be used, and it can be from the next picture on.
    await is(() => confirm(dialog).isDisabled(), false);
    await page.keyboard.press("Enter");
    await part.getByText("Harbour reports go out every day.").waitFor();
  },
  async "a lost answer is looked up and not sent again"({ page, example }) {
    const part = example("report-schedule");
    await part.getByLabel("The server").selectOption("vanishes");
    const dialog = await open(page, part);
    await dialog.getByLabel("Type Harbour to continue").fill("Harbour");
    await confirm(dialog).click();
    await part.getByText("No answer from the server").waitFor();
    await part.getByText("Harbour reports go out every week.").waitFor();
    await part.getByRole("button", { name: "Check the result" }).click();
    await part.getByText("Reports now go out every day.").waitFor();
    await part.getByRole("button", { name: "Change the schedule" }).waitFor();
  },
};
