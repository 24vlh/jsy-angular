import assert from "node:assert/strict";
import { is } from "../runner.mjs";

export const checks = {
  async "a silent station is tried again until it answers"({ page, example }) {
    const station = example("station-link");
    const top = () =>
      station
        .locator(".jsy-shell")
        .evaluate(
          (shell) =>
            shell.querySelector(".jsy-shell__content").getBoundingClientRect().top -
            shell.getBoundingClientRect().top,
        );
    const before = await top();
    assert.ok(before <= 1, `An empty message leaves ${before} px`);
    await station.getByRole("checkbox").uncheck();
    await station.getByRole("button", { name: "Ask the station" }).click();
    await station.locator(".jsy-notice--warning").waitFor();
    // The number of seconds and the attempts change only words, never the place of the page.
    await station.getByText(/^Next attempt in /).waitFor();
    const lost = await top();
    // An attempt takes half a second, and a locator looks only twice a second. The page looks with each drawing.
    await page.waitForFunction(
      () => document.querySelector("station-link").innerText.includes("Asking now"),
      null,
      { timeout: 8000 },
    );
    assert.equal(await top(), lost);
    await station.getByRole("checkbox").check();
    await station.locator(".jsy-notice--success").waitFor({ timeout: 8000 });
    await is(() => station.locator(".jsy-notice--warning").count(), 0);
  },
  async "a moment has the time of its zone"({ example }) {
    await is(() => example("last-reading").locator("time").textContent(), "5 minutes ago");
    const moments = example("high-water").locator("time[datetime='2026-12-24T18:40:00.000Z']");
    await is(() => moments.count(), 4);
    await moments.nth(2).getByText("7:40").waitFor();
    await moments.nth(3).getByText("7:40").waitFor();
    await moments.nth(3).getByText("25").waitFor();
  },
};
