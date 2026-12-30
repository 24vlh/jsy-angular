import assert from "node:assert/strict";
import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const link = (scope, name) => scope.getByRole("link", { name, exact: true });
const title = (scope) => scope.locator(".jsy-shell__content h3").textContent();
const holds = (node) => node.evaluate((element) => element === document.activeElement);

export const checks = {
  async "a row of pages stands at the lower edge of a narrow frame"({ page, example }) {
    const watch = example("watch-frame");
    const place = () =>
      watch.locator(".jsy-shell").evaluate((shell) => {
        const box = (name) => shell.querySelector(name).getBoundingClientRect();
        return box("nav").top >= box(".jsy-shell__content").bottom - 1 ? "below" : "above";
      });
    await page.setViewportSize({ width: 1280, height: 800 });
    await is(place, "above");
    await page.setViewportSize({ width: 390, height: 844 });
    await is(place, "below");
    await link(watch, "Events").click();
    await is(() => title(watch), "Events");
    await is(() => link(watch, "Events").getAttribute("aria-current"), "page");
    await page.goBack();
    await is(() => title(watch), "Today");
  },
  async "the lower edge of an example passes below the header of the guide"({ page, example }) {
    await page.setViewportSize({ width: 390, height: 844 });
    const above = () =>
      example("watch-frame")
        .getByRole("navigation")
        .evaluate((bar) => {
          const guide = document.querySelector(".masthead").getBoundingClientRect();
          scrollBy({ top: bar.getBoundingClientRect().top - guide.top - 8, behavior: "instant" });
          const { left, width, top, height } = bar.getBoundingClientRect();
          const there = document.elementFromPoint(left + width / 2, top + height / 2);
          return [top < guide.bottom, !!there.closest(".masthead")];
        });
    await is(above, [true, true]);
  },
  async "the folded menu closes behind a link and the search behind its cross"({ page, example }) {
    const frame = example("station-frame");
    await page.setViewportSize({ width: 390, height: 844 });
    const menu = frame.getByRole("navigation", { name: "Harbour station" });
    const search = frame.getByRole("combobox", { name: "Find a page" });
    // One line: the name and both signs.
    const [name, sign] = await Promise.all([
      frame.locator(".jsy-shell__title").boundingBox(),
      button(frame, "Menu").boundingBox(),
    ]);
    assert.ok(name.y < sign.y + sign.height && sign.y < name.y + name.height, "One line on top");
    await is(() => menu.isVisible(), false);
    await button(frame, "Menu").click();
    await button(frame, "Close menu").click();
    await menu.waitFor({ state: "hidden" });
    await is(() => holds(button(frame, "Menu")), true);
    await button(frame, "Menu").click();
    await link(menu, "Alerts").click();
    await menu.waitFor({ state: "hidden" });
    await is(() => title(frame), "Alerts");
    await is(() => holds(button(frame, "Menu")), true);
    await button(frame, "Search").click();
    await is(() => holds(search), true);
    await search.fill("log");
    await frame.getByRole("option", { name: /^Log/ }).click();
    await search.waitFor({ state: "hidden" });
    await is(() => title(frame), "Log");
    await button(frame, "Search").click();
    await button(frame, "Clear and close the search").click();
    await search.waitFor({ state: "hidden" });
    await is(() => holds(button(frame, "Search")), true);
  },
  async "an office keeps its pages in reach at every width"({ page, example }) {
    const office = example("harbour-office");
    const menu = office.getByRole("navigation", { name: "Harbour office" });
    await page.setViewportSize({ width: 390, height: 844 });
    await is(() => menu.locator("> a, > button").count(), 4);
    await button(menu, "More").click();
    await link(menu, "Berths").click();
    await is(() => title(office), "Berths");
    await is(() => button(menu, "More").getAttribute("aria-current"), "true");
    const boats = office.getByRole("combobox", { name: "Which boats" });
    await boats.selectOption("arriving");
    await office.getByText("Skua comes at 14:20").waitFor();
    await page.setViewportSize({ width: 1280, height: 800 });
    await is(() => menu.locator("> a").count(), 7);
    await is(() => link(menu, "Berths").getAttribute("aria-current"), "page");
    await is(() => office.getByRole("radio", { name: /^Arriving today/ }).isChecked(), true);
    await office.getByText("Leaving today: The list comes at 18:00.").waitFor();
    await office.getByRole("navigation", { name: "Where you are" }).getByRole("link").click();
    await is(() => title(office), "Today");
    await button(office, "Appearance: Light").click();
    await page.getByRole("menuitemradio", { name: "Dark" }).click();
    await is(() => page.locator("body").getAttribute("data-jsy-appearance"), "dark");
  },
};
