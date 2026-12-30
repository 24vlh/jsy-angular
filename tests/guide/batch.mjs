import { drawn, is } from "../runner.mjs";

export const checks = {
  async "one approval changes both and names each result"({ page, example }) {
    const alerts = example("pause-alerts");
    await alerts.getByRole("button", { name: "Pause both" }).click();
    await page
      .getByRole("dialog", { name: "Review the change" })
      .getByRole("button", { name: "Confirm" })
      .click();
    await alerts.getByText("Alerts by email and on the desktop are paused.").waitFor();
    await alerts.locator("summary", { hasText: "Email" }).click();
    await alerts.getByText("It was active before.").first().waitFor();
    await alerts.getByRole("button", { name: "Resume both" }).waitFor();
  },
  async "a search never changes what is selected"({ page, example }) {
    const rollout = example("station-rollout");
    await rollout.getByRole("button", { name: "Select all shown" }).click();
    await rollout.getByLabel("Find a station").fill("Bay");
    await rollout.getByText("4 selected, 3 not shown").waitFor();
    await rollout.getByRole("button", { name: "Report every 15 minutes" }).click();
    const dialog = page.getByRole("dialog", { name: "Review the change" });
    await dialog.getByText("4 stations").waitFor();
    for (const name of ["North Bay", "East Pier", "West Point", "South Inlet"])
      await dialog.getByText(name, { exact: true }).waitFor();
    await dialog.getByRole("button", { name: "Confirm" }).click();
    const heading = rollout.getByRole("heading");
    await is(() => heading.textContent(), "1 of 4 stations changed");
    await is(() => heading.evaluate((node) => node === document.activeElement), true);

    await rollout.getByRole("button", { name: "Check West Point" }).click();
    await is(() => heading.textContent(), "2 of 4 stations changed");
    await rollout.getByRole("checkbox", { name: "Select East Pier" }).check();
    await rollout.getByRole("checkbox", { name: "Select South Inlet" }).check();
    // A review shows what was chosen when it opened. The second tick belongs to it.
    await drawn(page);
    await rollout.getByRole("button", { name: "Send again to the selected ones" }).click();
    await page
      .getByRole("dialog", { name: "Send again" })
      .filter({ hasText: "2 stations" })
      .getByRole("button", { name: "Send again" })
      .click();
    await is(() => heading.textContent(), "4 of 4 stations changed");
    await rollout.getByRole("button", { name: "Change other stations" }).click();
    await is(
      () =>
        rollout.getByLabel("Find a station").evaluate((node) => node === document.activeElement),
      true,
    );
    await rollout.getByText("0 selected").waitFor();
    await rollout.getByLabel("Find a station").fill("");
    await is(() => rollout.getByText("Every 15 min", { exact: true }).count(), 4);
  },
};
