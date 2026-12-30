import assert from "node:assert/strict";
import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });

export const checks = {
  async "a copy goes on without the page and can be stopped"({ page, example }) {
    const pier = example("pier-copy");
    await button(pier, "Copy the readings").click();
    await pier.getByRole("list", { name: "Copy Outer pier" }).waitFor();
    await pier.getByText(/^[\d.]+ of 86\.0\u00a0MB/).waitFor();
    await page.reload();
    const stop = button(pier, "Stop copying");
    await stop.waitFor();
    assert.match(await pier.innerText(), /The copy of yesterday stays\. This one is deleted\./);
    await stop.click();
    await pier.getByRole("paragraph").getByText("Stopped. The copy of yesterday stays.").waitFor();
    await button(pier, "Start again").click();
    await button(pier, "Stop copying").waitFor({ timeout: 8000 });
  },
  async "several copies run, one fails, and the list says so"({ page, example }) {
    const copies = example("station-copies");
    const row = (name) => copies.locator(".jsy-record", { hasText: name });
    const server = copies.getByLabel("The server");
    await button(copies, "Copy North basin").click();
    await row("North basin").getByRole("progressbar", { name: "Copy North basin" }).waitFor();
    await server.selectOption("full");
    await button(copies, "Copy Outer pier").click();
    await button(copies, "Running work: 2 running").waitFor();
    // In a row the bar stands below the words, in the same cell.
    const [words, bar] = await Promise.all([
      row("North basin").locator(".jsy-status").boundingBox(),
      row("North basin").getByRole("progressbar").boundingBox(),
    ]);
    assert.ok(bar.y >= words.y + words.height - 2 && bar.width > 60, "The bar has its own line");
    await row("Outer pier").getByText("No room on the disk").waitFor({ timeout: 15_000 });
    // The view is closed, so a message says it and leads there.
    await button(page, "Show it").click();
    const panel = copies.getByRole("region", { name: "Outer pier" });
    await panel
      .getByRole("paragraph")
      .getByText(/^The disk has no room for 86 MB\. The copy of yesterday stays/)
      .waitFor();
    await is(() => panel.getByRole("listitem").count(), 3);
    await server.selectOption("good");
    await button(panel, "Try again").click();
    await panel.getByRole("progressbar").waitFor();
  },
  async "a server that is silent leaves the last state"({ example }) {
    const copies = example("station-copies");
    await button(copies, "Copy South quay").click();
    await button(copies, "South quay").click();
    const panel = copies.getByRole("region", { name: "South quay" });
    await panel.getByRole("progressbar").waitFor();
    await copies.getByLabel("The server").selectOption("silent");
    await panel
      .getByRole("paragraph")
      .getByText("No connection. The work goes on without this page.")
      .waitFor({ timeout: 15_000 });
    await button(panel, "Stop copying").click();
    await panel.getByText("That did not work. Try again.").waitFor();
    await copies.getByLabel("The server").selectOption("good");
    await panel
      .getByRole("paragraph")
      .getByText("No connection.")
      .waitFor({ state: "hidden", timeout: 20_000 });
  },
};
