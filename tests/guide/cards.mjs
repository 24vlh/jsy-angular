import { clipboard, copying, is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "a draft survives Escape and goes away with Discard edits"({ page, example }) {
    const panel = example("report-panel");
    const edit = button(panel, "Edit");
    const dialog = panel.getByRole("dialog", { name: "Edit report" });
    const title = dialog.getByLabel("Report title");
    await edit.press("Enter");
    await is(() => focused(title), true);
    await title.fill("Evening notes");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await is(() => focused(edit), true);
    await edit.click();
    await is(() => title.inputValue(), "Evening notes");
    await button(dialog, "Discard edits").click();
    await dialog.waitFor({ state: "hidden" });
    await edit.click();
    await is(() => title.inputValue(), "Morning report");
    await title.fill("Night report");
    await dialog.getByLabel("Notes").fill("Fog");
    await button(dialog, "Save").click();
    await panel.getByRole("heading", { name: "Night report" }).waitFor();
    await is(() => panel.locator("[data-notes]").textContent(), "Fog");
  },
  "the report ID and the table can be copied": copying(async ({ page, example }) => {
    const panel = example("report-panel");
    const copied = () => clipboard(page);
    await button(panel, "Copy").click();
    await panel.getByText("Report ID copied.").waitFor();
    await is(copied, "readings-harbour-morning-0600-0800");
    const open = button(panel, "Data table");
    await open.click();
    const dialog = panel.getByRole("dialog", { name: "Morning readings" });
    await button(dialog, "Copy table").click();
    await dialog.getByText("Table copied.").waitFor();
    await is(copied, "Time\tNorth basin\tEast channel\n06:00\t1\t3\n07:00\t2\t3\n08:00\t3\t2");
    await button(dialog, "Close").click();
    await is(() => focused(open), true);
    // Without the clipboard the panel says what to do.
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
    await button(panel, "Copy").click();
    await panel.getByText("Select the text and copy it manually.").waitFor();
  }),
  async "the small panels refresh and show details"({ example }) {
    const sync = example("sync-panel");
    await button(sync, "Refresh").click();
    await button(sync, "Refresh").click();
    await sync.getByText("Snapshot 3").waitFor();
    const storage = example("storage-panel");
    const details = button(storage, "Details");
    await details.click();
    await storage.getByText(/Photos 12 GB/).waitFor();
    await is(() => details.getAttribute("aria-expanded"), "true");
  },
};

export const phone = {
  async "the buttons of a long form stay on the screen"({ page, example }) {
    await page.setViewportSize({ width: 390, height: 360 });
    await button(example("report-panel"), "Edit").tap();
    const dialog = example("report-panel").getByRole("dialog", { name: "Edit report" });
    const save = button(dialog, "Save");
    await save.waitFor();
    const inside = async () => {
      const box = await save.boundingBox();
      return box.y >= 0 && box.y + box.height <= 360;
    };
    await is(inside, true);
    await dialog.getByLabel("Notes").scrollIntoViewIfNeeded();
    await is(inside, true);
  },
};
