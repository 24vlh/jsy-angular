import { is } from "../runner.mjs";

export const checks = {
  async "a careless Enter loses nothing"({ page, example }) {
    const drafts = example("delete-draft");
    await drafts.getByRole("button", { name: "Delete a draft" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Delete this draft?" });
    await dialog.waitFor();
    await page.keyboard.press("Enter");
    await is(() => dialog.count(), 0);
    await is(() => drafts.getByRole("status").textContent(), "3 drafts");
    await page.keyboard.press("Enter");
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    await is(() => drafts.getByRole("status").textContent(), "2 drafts");
  },
  async "a refused retirement stays open until it succeeds"({ page, example }) {
    const stations = example("retire-stations");
    await stations.getByRole("button", { name: "Retire North basin" }).click();
    const dialog = page.getByRole("alertdialog");
    const accept = dialog.getByRole("button", { name: "Retire the station" });
    await dialog.getByRole("textbox").fill("North basin");
    await accept.click();
    await dialog.getByRole("alert").getByText("The office did not answer.").waitFor();
    await accept.click();
    await is(() => dialog.count(), 0);
    await is(() => stations.getByText("North basin", { exact: true }).count(), 0);
  },
  async "Undo in a message brings the report back"({ page, example }) {
    const report = example("archive-report");
    await report.getByRole("button", { name: "Archive the report" }).click();
    await is(() => report.getByRole("status").textContent(), "In the archive");
    await page.getByRole("button", { name: "Undo" }).click();
    await is(() => report.getByRole("status").textContent(), "On the desk");
  },
};
