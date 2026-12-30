import { is } from "../runner.mjs";
export const checks = {
  async "Shift ticks the rows between and Delete removes them"({ example }) {
    const reports = example("report-ticks");
    await reports.getByRole("checkbox", { name: "Select Morning report" }).click();
    await reports
      .getByRole("checkbox", { name: "Select Noon report" })
      .click({ modifiers: ["Shift"] });
    await reports.getByText("2 selected").waitFor();
    await reports.getByRole("button", { name: "Delete" }).click();
    await reports.getByRole("rowheader", { name: "Noon report" }).waitFor({ state: "detached" });
    await is(async () => reports.getByRole("rowheader").count(), 1);
  },
  async "a full tray takes no fourth station"({ example }) {
    const tray = example("station-tray");
    for (const name of ["North basin", "South quay", "Outer pier"])
      await tray.getByRole("button", { name: `Compare ${name}` }).click();
    const fourth = tray.getByRole("button", { name: "Compare Western inlet" });
    await is(async () => fourth.isDisabled(), true);
    await tray.getByRole("button", { name: "Remove South quay" }).click();
    await tray.getByText("Room for one more").waitFor();
    await is(async () => fourth.isDisabled(), false);
  },
  async "all twelve reports are deleted and come back"({ page, example }) {
    const desk = example("report-desk");
    await desk.getByRole("checkbox", { name: "Select all shown" }).click();
    await desk.getByRole("button", { name: "Select all 12" }).click();
    await desk.getByRole("strong").getByText("12 selected").waitFor();
    await desk.getByText("7 not shown here").waitFor();
    await desk.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await desk.getByRole("checkbox", { name: "Select North basin, morning" }).waitFor();
    await is(async () => desk.getByRole("checkbox", { checked: true }).count(), 0);
  },
};
