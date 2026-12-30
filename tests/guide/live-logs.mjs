import { readFile } from "node:fs/promises";
import { copying, fingers, inWindow, is, resting } from "../runner.mjs";

const lastTime = (log) => log.locator(".jsy-log__entry time").last().textContent();
const rows = (log) => log.locator(".jsy-log__entry").count();

export const checks = {
  async "a log waits for its reader and counts what is new"({ page, example }) {
    const build = example("build-log");
    const log = build.getByRole("log", { name: "Build output" });
    await log.getByText("Page 12 is ready").waitFor();
    await log.focus();
    await page.keyboard.press("Home");
    await build.getByRole("button", { name: "Follow again" }).waitFor();
    await build.getByRole("button", { name: "Build the next page" }).click();
    await build.getByText("Paused, 1 new line").waitFor();
    await is(() => log.getByText("Page 13 is ready").count(), 0);
    await log.focus();
    await page.keyboard.press("End");
    await log.getByText("Page 13 is ready").waitFor();
    await build.getByRole("button", { name: "Pause" }).waitFor();
  },
  async "a filter shows only the warning"({ example }) {
    const checksLog = example("quality-log");
    await is(() => rows(checksLog), 3);
    await checksLog.getByRole("checkbox", { name: "Warnings only" }).check();
    await is(() => rows(checksLog), 1);
    await checksLog.getByText("Left channel too loud").waitFor();
  },
  async "fifty lines a second leave the page free"({ page, example }) {
    const router = example("busy-router");
    const log = router.getByRole("log");
    await is(() => lastTime(log), "100000");
    await router.getByRole("button", { name: "Send 50 lines a second" }).click();
    await is(async () => Number(await lastTime(log)) > 100_020, true);
    await is(async () => (await rows(log)) < 150, true);
    await log.hover();
    await page.mouse.wheel(0, -300);
    await router.getByRole("button", { name: "Follow again" }).waitFor();
    await resting(log);
    const before = await lastTime(log);
    await router.getByText(/Paused, \d+ new lines/).waitFor();
    await is(() => lastTime(log), before);
    await router.getByRole("button", { name: "Stop", exact: true }).click();
    await router.getByText("100000 lines kept").waitFor();
  },
  async "a log is searched while lines arrive and saved with its zone"({ page, example }) {
    const gateway = example("gateway-log");
    const field = gateway.getByRole("textbox", { name: "Search the log" });
    // 800 of 1,000 lines are kept, and every fifth one is a refused password.
    await gateway.getByText("200 lines are no longer kept").waitFor();
    await field.fill("refused");
    await gateway.getByText("160 matches").waitFor();
    await field.press("Shift+Enter");
    await gateway.getByText("Match 160 of 160").waitFor();
    const current = gateway.locator("[aria-current=true] time");
    const place = await current.innerText();
    // The first match is 800 lines away, so it was not in the page before.
    await field.press("Enter");
    await gateway.getByText("Match 1 of 160").waitFor();
    await is(() => current.count(), 1);
    await is(() => inWindow(current), true);
    await field.press("Shift+Enter");
    await is(() => current.innerText(), place);
    await gateway.getByRole("button", { name: "Receive 100 lines" }).click();
    await gateway.getByText("Paused, 100 new lines").waitFor();
    await is(() => current.innerText(), place);
    await gateway.getByText("300 lines are no longer kept").waitFor();
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      gateway.getByRole("button", { name: "Save all lines" }).click(),
    ]);
    const lines = (await readFile(await file.path(), "utf8")).trimEnd().split("\n");
    // The first kept line is number 301, 25 minutes after the first one, in summer time or not.
    await is(
      async () => lines.slice(0, 5),
      [
        "# Harbour gateway",
        "# 2027-03-28T02:55:00.000+02:00 to 2027-03-28T05:01:35.000+03:00",
        "# Time zone Europe/Helsinki",
        "# 800 lines",
        "# 300 earlier lines are no longer kept",
      ],
    );
    await is(async () => lines.length, 805);
    await is(async () => lines[5], "2027-03-28T02:55:00.000+02:00\tDoor\tPier gate opened");
  },
  "a hidden line stays in the selection for support": copying(async ({ page, example }) => {
    const monitor = example("transfer-monitor");
    await monitor
      .getByRole("checkbox", { name: "Select Copy Copied the cover image" })
      .last()
      .check();
    await monitor.getByRole("checkbox", { name: "Select Read Opened the list" }).last().check();
    await monitor.getByLabel("Find in the messages").fill("cover");
    await monitor.getByRole("button", { name: "Review 2 selected, 1 not shown" }).click();
    const dialog = page.getByRole("dialog", { name: "Selected lines" });
    await dialog.getByRole("button", { name: "Copy Lines to send to support" }).click();
    await dialog.getByText("Lines to send to support copied").waitFor();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    await is(async () => text.split("\n").length, 2);
    await is(async () => /Opened the list/.test(text) && /cover image/.test(text), true);
    await dialog.getByRole("button", { name: "Close" }).click();
    await is(() => dialog.isVisible(), false);
    await monitor.getByLabel("Machine").selectOption("Mobile");
    await monitor.getByLabel("Find in the messages").fill("");
    await monitor.getByText("Connected to Mobile").waitFor();
    await monitor.getByRole("button", { name: "Review 0 selected" }).waitFor();
  }),
};

export const phone = {
  async "a finger that reads older lines stops the log"({ page, example }) {
    const router = example("busy-router");
    const log = router.getByRole("log");
    await log.scrollIntoViewIfNeeded();
    await router.getByRole("button", { name: "Send 50 lines a second" }).tap();
    await log.scrollIntoViewIfNeeded();
    const box = await log.boundingBox();
    const touch = await fingers(page);
    const x = box.x + box.width / 2;
    const start = box.y + box.height / 3;
    await touch("touchStart", { x, y: start });
    for (let step = 1; step <= 6; step += 1) await touch("touchMove", { x, y: start + step * 15 });
    await touch("touchEnd");
    await router.getByRole("button", { name: "Follow again" }).waitFor();
    await router.getByRole("button", { name: "Stop", exact: true }).tap();
  },
};
