import { readFile } from "node:fs/promises";
import { is } from "../runner.mjs";

export const checks = {
  async "the page names every handle"({ page }) {
    const entry = await readFile("projects/jsy-angular/src/testing/public-api.ts", "utf8");
    // The handles of all fields share this one, and nobody asks for it by itself.
    const handles = entry
      .match(/\bJsy\w+Harness\b/g)
      .filter((name) => name !== "JsyControlHarness");
    const named = page.locator("main table tbody td:first-child code");
    await is(async () => (await named.allTextContents()).toSorted(), handles.toSorted());
  },
};
