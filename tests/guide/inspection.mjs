import { is } from "../runner.mjs";

export const checks = {
  async "a finding opens with its evidence, and the list keeps the place"({ page, example }) {
    const backup = example("backup-check");
    await backup.getByText("Complete, but never restored").waitFor();
    const row = backup.getByRole("button", { name: /^Restore/ });
    await row.click();
    await is(
      () => page.evaluate(() => document.activeElement.textContent.trim()),
      "Restore · 2 / 2",
    );
    await backup.getByText("Evidence").click();
    await backup.getByText("11 January").waitFor();
    await backup.getByRole("button", { name: "Back to the list" }).click();
    await is(() => row.evaluate((node) => node === document.activeElement), true);
  },
  async "the last report stays until a better one arrives"({ page, example }) {
    const review = example("document-review");
    await review.getByRole("button", { name: /^Editor/ }).click();
    await review.getByText("The certificate for revision 2 is missing").waitFor();
    const server = review.getByLabel("The certificate of the editor");
    await server.selectOption("silent");
    await review.getByRole("button", { name: "Check again" }).click();
    await review.getByText("Checking again. You see the last report.").waitFor();
    await is(() => review.getByRole("progressbar").count(), 1);
    await review.getByText("The server did not answer. This is still the last report.").waitFor();
    await server.selectOption("found");
    await review.getByRole("button", { name: "Check again" }).click();
    await review.getByText("This signature covers revision 2.").waitFor();
    await review.getByText("Editor · 2 / 3").waitFor();
    await review.getByText("The text changed after signing").waitFor();
    await review.getByRole("button", { name: "Preview the signature" }).click();
    await page.getByRole("dialog", { name: "Signature of the editor" }).waitFor();
    await page.keyboard.press("Escape");
  },
  async "a cancelled check changes nothing"({ page, example }) {
    const review = example("document-review");
    // A report that arrives in spite of the cancelling would say something else.
    await review.getByLabel("The certificate of the editor").selectOption("found");
    await review.getByRole("button", { name: "Check again" }).click();
    await review.getByRole("button", { name: "Cancel" }).click();
    await review.getByText("Cancelled. This is still the last report.").waitFor();
    // Longer than the check of the example takes.
    await page.waitForTimeout(3500);
    await is(() => review.getByText("Two signatures need attention").count(), 1);
    await is(() => review.getByText("Cancelled. This is still the last report.").count(), 1);
  },
};
