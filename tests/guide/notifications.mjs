import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "a dismissed result passes the focus on"({ page, example }) {
    const results = example("report-results");
    await button(results, "Dismiss Report saved").press("Enter");
    await is(() => focused(button(results, "Dismiss Export stopped")), true);
    await page.keyboard.press("Space");
    await is(() => focused(button(results, "Run checks")), true);
    await page.keyboard.press("Enter");
    await button(results, "Retry export").press("Enter");
    await is(() => focused(button(results, "Dismiss Export ready")), true);
    await button(results, "Dismiss Report saved").waitFor();
  },
  async "a timed result waits while the timers pause"({ page, example }) {
    const results = example("report-results");
    const reading = button(results, "Dismiss New reading");
    const pause = results.getByRole("checkbox", { name: "Pause timers" });
    await page.clock.install();
    await pause.check();
    await button(results, "Add reading").click();
    await reading.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    await page.clock.fastForward(20_000);
    await is(() => reading.isVisible(), true);
    await pause.uncheck();
    await page.clock.runFor(300);
    await page.clock.fastForward(9_000);
    await reading.waitFor({ state: "detached" });
    await is(() => focused(pause), true);
  },
  async "a save tells its revision and a removal can be undone"({ example }) {
    const draft = example("save-notice");
    const save = button(draft, "Save draft");
    await save.click();
    await save.click();
    await draft.getByText("Revision 2", { exact: true }).waitFor();
    await button(draft, "Dismiss save Draft saved").click();
    await is(() => focused(save), true);
    const queue = example("undo-removal");
    await button(queue, "Remove map from queue").click();
    await button(queue, "Undo").click();
    await is(() => focused(button(queue, "Remove map from queue")), true);
  },
};
