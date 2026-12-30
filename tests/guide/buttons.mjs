import assert from "node:assert/strict";
import { is, isNot } from "../runner.mjs";

export const checks = {
  async "saving takes a moment and keeps the focus"({ example }) {
    const list = example("reading-list");
    const save = list.locator('button[type="submit"]');
    await save.focus();
    await save.press("Enter");
    await is(() => save.getAttribute("aria-busy"), "true");
    await list.getByText("Saved to reading list").waitFor();
    await is(() => save.textContent().then((text) => text.trim()), "Remove from list");
    await is(() => save.evaluate((node) => node === document.activeElement), true);
    await list.getByRole("checkbox", { name: "Make list read-only" }).check();
    await is(() => save.isDisabled(), true);
  },
  async "a button stops at the last copy and starts again"({ example }) {
    const print = example("print-copies");
    const add = print.getByRole("button", { name: "Add copy" });
    for (let copies = 2; copies <= 5; copies++) await add.click();
    await is(() => print.locator("output").textContent(), "5 of 5");
    await is(() => add.isDisabled(), true);
    await print.getByRole("button", { name: "Reset" }).click();
    await is(() => print.locator("output").textContent(), "1 of 5");
  },
  async "chosen drafts leave the list together and come back"({ example }) {
    const drafts = example("archive-drafts");
    const archive = drafts.getByRole("button", { name: /^Archive selected/ });
    await is(() => archive.isDisabled(), true);
    await drafts.getByRole("checkbox", { name: "Sensor checks" }).check();
    await drafts.getByRole("checkbox", { name: "Shift notes" }).check();
    await archive.click();
    await is(() => drafts.locator("output").textContent(), "2 of 3 archived");
    await is(() => drafts.getByRole("checkbox").count(), 1);
    await drafts.getByRole("button", { name: "Restore all" }).click();
    await is(() => drafts.getByRole("checkbox").count(), 3);
  },
  async "the main button takes the colour that somebody chooses, also in a control"({
    page,
    example,
  }) {
    const evening = example("evening-at-the-pier");
    const join = evening.getByRole("button", { name: "Join the walk" });
    const colour = () => join.evaluate((node) => getComputedStyle(node).backgroundColor);
    const beside = () =>
      evening
        .locator("section .jsy-link, section .jsy-button:not(.jsy-button--primary)")
        .evaluateAll((nodes) =>
          nodes.map((node) => [
            getComputedStyle(node).color,
            getComputedStyle(node).backgroundColor,
          ]),
        );
    const [neutral, rest] = [await colour(), await beside()];
    await evening.getByRole("radio", { name: "Colour of the section" }).check();
    await page.mouse.move(1, 1);
    await isNot(colour, neutral);
    assert.deepEqual(await beside(), rest);
    await evening.getByRole("radio", { name: "Black or white" }).check();
    await is(colour, neutral);
    await evening.getByLabel("Email address").fill(["ines", "example.invalid"].join("@"));
    await join.click();
    await evening.getByRole("heading", { name: "You are on the list" }).waitFor();
  },
  async "a button that stays pressed says so"({ example }) {
    const pin = example("pin-panel").getByRole("button", { name: "Pin panel" });
    await is(() => pin.getAttribute("aria-pressed"), "false");
    await pin.press("Space");
    await is(() => pin.getAttribute("aria-pressed"), "true");
    const tools = example("icon-controls");
    await tools.getByRole("button", { name: "Clone", exact: true }).click();
    await is(() => tools.locator("output").textContent(), "3 pinned");
    await tools.getByRole("button", { name: "Unpin Clone" }).click();
    await is(() => tools.locator("output").textContent(), "2 pinned");
  },
  async "drawings take the style of the application, and a button keeps its name"({ example }) {
    const tools = example("icon-controls");
    const style = tools.getByRole("combobox", { name: "Visual class" });
    const drawings = tools.locator("svg.jsy-icon");
    const line = () =>
      drawings
        .first()
        .evaluate((node) =>
          Number.parseFloat(getComputedStyle(node.querySelector("path")).strokeWidth),
        );
    const usual = await line();
    for (const name of ["saas", "desktop", "workstation", "website", "social"]) {
      await style.selectOption(name);
      // Every drawing changes, also the ones below that somebody has pinned.
      await is(async () => tools.locator(`svg.jsy-icon--${name}`).count(), await drawings.count());
    }
    // Workstation has the line of the standard, so the thinner one of SaaS shows the difference.
    await style.selectOption("saas");
    await is(async () => (await line()) < usual, true);
    // The drawing itself says nothing. The words of the button do.
    assert.equal(await tools.locator("svg:not([aria-hidden=true])").count(), 0);
    await tools.getByRole("button", { name: "Restore", exact: true }).waitFor();
  },
  async "the choice for a button on a picture shows at once and the button works"({ example }) {
    const pier = example("pier-keep");
    const place = pier.locator(".jsy-on-picture");
    const names = {
      solid: "jsy-buttons-solid",
      line: "jsy-buttons-line",
      glass: "jsy-buttons-glass",
    };
    for (const [ground, name] of Object.entries(names)) {
      await pier.getByRole("combobox").selectOption(ground);
      await is(() => place.getAttribute("class"), `jsy-on-picture ${name}`);
    }
    await pier.getByRole("button", { name: "Keep" }).click();
    await pier.getByText("The picture is in your collection.").waitFor();
  },
};
