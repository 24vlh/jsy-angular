import assert from "node:assert/strict";
import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const options = (scope) => scope.getByRole("option");

export const checks = {
  async "a language is found by typing and Escape keeps the old one"({ example }) {
    const language = example("language-picker");
    const field = language.getByRole("combobox", { name: "Language" });
    await field.fill("fr");
    await language.getByRole("option", { name: "French" }).click();
    await is(() => language.locator("output").textContent(), "fr");
    await field.fill("en");
    await field.press("Escape");
    await is(() => field.inputValue(), "French");
    await button(language, "Clear").click();
    await is(() => language.locator("output").textContent(), "No language selected");
    await is(() => field.inputValue(), "");
  },
  async "a locked choice opens with its button"({ example }) {
    const target = example("locked-destination");
    const field = target.getByRole("combobox", { name: "Destination" });
    await is(() => field.isDisabled(), true);
    await is(() => field.inputValue(), "Local archive");
    await button(target, "Unlock").click();
    await is(() => field.isDisabled(), false);
    await field.press("ArrowDown");
    await is(
      () => target.getByRole("option", { name: "Local archive" }).getAttribute("aria-selected"),
      "true",
    );
    await field.press("ArrowDown");
    await field.press("Enter");
    await is(() => field.inputValue(), "Shared archive");
  },
  async "a newer search wins and an offline station cannot be chosen"({ page, example }) {
    const report = example("station-search");
    const field = report.getByRole("combobox", { name: "Station" });
    const chosen = () => report.locator("h3").textContent();
    // The answer for "pier" takes longer than the one for "outer".
    await field.fill("pier");
    await page.waitForTimeout(300);
    await field.fill("outer");
    await is(
      () =>
        options(report)
          .allInnerTexts()
          .then((all) => all.length),
      1,
    );
    await page.waitForTimeout(1800);
    await is(() => options(report).count(), 1);
    await field.press("Enter");
    await is(chosen, "Outer pier");
    await is(() => report.locator("input[name=station]").inputValue(), "outer");
    await field.fill("east");
    await is(() => options(report).first().getAttribute("aria-disabled"), "true");
    await field.press("Enter");
    await is(chosen, "Outer pier");
    await field.fill("lake");
    await report.locator(".jsy-combobox__status").getByText("No match").waitFor();
    await field.press("Tab");
    await is(() => field.inputValue(), "Outer pier");
    const nearest = button(report, "Use the nearest station");
    const [clear, own] = await Promise.all(
      [button(report, "Clear"), nearest].map((part) => part.boundingBox()),
    );
    assert.deepEqual([own.y, own.x > clear.x], [clear.y, true], "The two buttons share no row");
    await button(report, "Clear").click();
    await is(chosen, "None");
    await is(() => focused(field), true);
    await nearest.click();
    await is(() => field.inputValue(), "North basin");
    // With keys, while the list is open and the slow search for pier still runs.
    await field.fill("pier");
    await report.getByRole("listbox").waitFor();
    await nearest.focus();
    await is(() => report.getByRole("listbox").count(), 0);
    await nearest.press("Enter");
    await page.waitForTimeout(1800);
    await is(chosen, "North basin");
    await is(() => field.inputValue(), "North basin");
  },
  async "readings follow several chosen stations"({ page, example }) {
    const readings = example("reading-filter");
    const rows = readings.locator("ul li");
    const field = readings.getByRole("combobox", { name: "Stations" });
    await is(() => rows.count(), 5);
    await field.click();
    await readings.getByRole("option", { name: "Outer pier" }).click();
    await is(() => rows.count(), 2);
    await page.keyboard.type("quay");
    await page.keyboard.press("Enter");
    await is(() => rows.count(), 3);
    await page.keyboard.press("Escape");
    await button(readings, "Remove Outer pier").click();
    await is(() => rows.allTextContents(), ["09:20 · South quay · 3.05 m"]);
    await is(() => focused(button(readings, "Remove South quay")), true);
  },
};
