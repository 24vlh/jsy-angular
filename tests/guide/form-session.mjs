import { is } from "../runner.mjs";

export const checks = {
  async "a refused note comes back after a reload and leaves the device once it is saved"({
    page,
    example,
  }) {
    const note = example("field-note");
    await note.getByRole("checkbox", { name: "The server refuses" }).check();
    await note.getByLabel("Note").fill("Gate 2 sticks.");
    await note.getByText("The server is full. Your note stays on this device.").waitFor();
    await page.reload();
    await is(() => note.getByLabel("Note").inputValue(), "Gate 2 sticks.");
    // The box is empty again, so the server takes the note by itself after a moment.
    await note.getByText(/^Saved /).waitFor();
    await page.reload();
    await note.getByText("No changes").waitFor();
    await is(() => note.getByLabel("Note").inputValue(), "");
  },
  async "nobody overwrites a version that they have not seen"({ example }) {
    const report = example("station-report");
    const status = report.locator("jsy-save-status").getByRole("status");
    await report.getByLabel("Title").fill("Quiet morning");
    await report.getByRole("button", { name: "Let someone else change it" }).click();
    await report.getByRole("button", { name: "Save", exact: true }).click();
    await report
      .getByText("The other version says “Morning at the North basin, checked”")
      .waitFor();
    await report.getByRole("button", { name: "Keep my version" }).click();
    await is(() => status.textContent(), "Saved");
    // The pressed button is gone. The text beside it keeps the place.
    await is(() => status.evaluate((node) => node === document.activeElement), true);
    await is(() => report.getByLabel("Title").inputValue(), "Quiet morning");
  },
  async "leaving a changed record asks first"({ page, example }) {
    const report = example("station-report");
    await report.getByLabel("Title").fill("");
    await report.getByRole("button", { name: "Save", exact: true }).click();
    await report.getByRole("group", { name: "One entry needs a change" }).waitFor();
    await report.getByRole("button", { name: /^Title:/ }).click();
    await is(
      () => report.getByLabel("Title").evaluate((node) => node === document.activeElement),
      true,
    );
    await report.getByRole("button", { name: "Outer pier" }).click();
    const question = page.getByRole("alertdialog", { name: "Leave without saving?" });
    await question.getByRole("button", { name: "Stay here" }).click();
    await is(() => report.getByLabel("Title").inputValue(), "");
    await report.getByRole("button", { name: "Outer pier" }).click();
    await question.getByRole("button", { name: "Leave" }).click();
    await is(() => report.getByLabel("Title").inputValue(), "Swell at the outer pier");
  },
  async "a page that reads itself again keeps what somebody typed"({ example }) {
    const radio = example("radio-settings");
    const values = async () =>
      Promise.all(
        ["Radio name", "Channel", "Antenna"].map((name) => radio.getByLabel(name).inputValue()),
      );
    await is(values, ["North basin", "12", "Roof"]);
    await radio.getByLabel("Radio name").fill("Old mole");
    await radio.getByLabel("Antenna").selectOption("Mast");
    await radio.getByRole("button", { name: "Read the station again" }).click();
    await is(values, ["Old mole", "16", "Mast"]);
  },
};
