import { is } from "../runner.mjs";

const focused = (page) => page.evaluate(() => document.activeElement.textContent.trim());

export const checks = {
  async "accepting keeps the evidence and the place"({ page, example }) {
    const copy = example("accept-copy");
    await copy.getByRole("button", { name: "Accept Cover image" }).click();
    await copy.getByText("Accepted").waitFor();
    await is(() => copy.getByRole("button", { name: "Accept Cover image" }).count(), 0);
    await is(() => focused(page), "Cover image");
    await page.keyboard.press("Enter");
    await copy.getByText("The original and the copy have 48 KB each.").waitFor();
  },
  async "a tick stays while another report changes"({ page, example }) {
    const archive = example("archive-results");
    const tick = (name) => archive.getByRole("checkbox", { name: `Select ${name}` });
    await tick("Visibility log").check();
    await archive.getByRole("button", { name: "Check Wind log" }).click();
    await tick("Wind log").waitFor();
    await is(() => tick("Visibility log").isChecked(), true);
    await tick("Wind log").check();
    const review = archive.getByRole("button", { name: "Copy the selected ones again" });
    await review.click();
    const dialog = page.getByRole("dialog", { name: "Copy again" });
    await dialog.getByText("Wind log").first().waitFor();
    await dialog.getByText("Visibility log").first().waitFor();
    await dialog.getByRole("button", { name: "Copy again" }).click();
    await is(() => focused(page), "Wind log");
    await archive.getByRole("button", { name: "Accept Wind log" }).click();
    await archive.getByRole("button", { name: "Accept Visibility log" }).click();
    await is(() => archive.getByText("Accepted").count(), 3);
    await is(() => review.count(), 0);
  },
};
