// What the guide itself offers around its examples. These checks begin on its first page.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { clipboard, copying, is } from "../runner.mjs";

/** Opens the search with its keys. The keys count as soon as the page is alive. */
async function search(page) {
  const found = page.getByRole("dialog", { name: "Search guide" });
  await page.keyboard.press("ControlOrMeta+k");
  await found.waitFor();
  return {
    found,
    field: found.getByRole("searchbox"),
    names: () => found.locator(".jsy-page-directory__title").allTextContents(),
  };
}

export const checks = {
  async "a word that people use for a part leads to its page"({ page }) {
    const { found, field, names } = await search(page);
    await field.fill("tooltip");
    await is(names, ["Hints and popovers"]);
    await field.fill("select all");
    await is(async () => (await names()).includes("Tick rows in a table"), true);
    // A page of this name comes before the others that have such a part too.
    await field.fill("dialog");
    await is(async () => (await names())[0], "Dialogs");
    await field.press("Enter");
    await page.waitForURL(/\/dialogs$/);
    await is(() => page.locator("main h1").first().textContent(), "Dialogs");
    await is(() => found.count(), 0);
  },
  async "the search stays within a topic until it is cleared"({ page }) {
    const { found, field, names } = await search(page);
    const all = (await names()).length;
    assert.ok(all > 60, `Only ${all} pages`);
    await field.fill("picture");
    await is(async () => (await names()).includes("Image viewer"), true);
    await found
      .getByRole("combobox", { name: "Search in" })
      .selectOption({ label: "Actions and icons" });
    await is(names, []);
    await found.getByText("No matching pages").waitFor();
    await found.getByRole("button", { name: "Clear" }).click();
    await is(async () => (await names()).length, all);
    await page.keyboard.press("Escape");
    await is(() => found.count(), 0);
  },
  "every file of an example can be read and copied as it is": copying(async ({ page, origin }) => {
    await page.goto(`${origin}/reorder`);
    const opener = page.getByRole("button", { name: "Code for Quick access" });
    await opener.click();
    const source = page.getByRole("dialog", { name: "Quick access" });
    for (const [tab, file] of [
      ["Component", "quick-access.component.ts"],
      ["Template", "quick-access.component.html"],
      ["Service", "quick-access.service.ts"],
      ["Data", "tools.ts"],
    ]) {
      await source.getByRole("tab", { name: tab }).click();
      await source.getByRole("button", { name: `Copy ${file}` }).click();
      const written = await readFile(`projects/docs/src/examples/reorder/${file}`, "utf8");
      await is(async () => (await clipboard(page)).trimEnd(), written.trimEnd());
    }
    await source.getByRole("button", { name: "Close" }).click();
    await is(() => source.count(), 0);
    await is(() => opener.evaluate((it) => it === document.activeElement), true);
  }),
};
