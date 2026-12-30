import { is } from "../runner.mjs";

const state = (part, name) => part.locator(`.jsy-state[data-jsy-state="${name}"]`).waitFor();

export const checks = {
  async "a failure keeps the reports that were there"({ example }) {
    const search = example("report-search");
    await state(search, "ready");
    await search.getByLabel("The server").selectOption("fails");
    await search.getByRole("button", { name: "Refresh" }).click();
    await state(search, "stale");
    await is(() => search.getByRole("listitem").count(), 4);
    await search.getByLabel("The server").selectOption("answers");
    await search.getByRole("button", { name: "Try again" }).click();
    await state(search, "ready");
    await is(
      () => search.locator(".jsy-state").evaluate((node) => node === document.activeElement),
      true,
    );
  },
  async "a search without a match offers the way back"({ example }) {
    const search = example("report-search");
    await state(search, "ready");
    const field = search.getByLabel("Find a report");
    await field.fill("pier");
    await search.getByRole("heading", { name: "1 report about “pier”" }).waitFor();
    await field.fill("lake");
    await search.getByRole("heading", { name: "No report about “lake”" }).waitFor();
    await search.getByRole("button", { name: "Show every report" }).click();
    await search.getByRole("heading", { name: "4 reports" }).waitFor();
    await is(() => field.evaluate((node) => node === document.activeElement), true);
  },
};
