import assert from "node:assert/strict";
import { is, newTab } from "../../runner.mjs";

const wide = { width: 1280, height: 800 };
const narrow = { width: 390, height: 844 };
const button = (page, name) => page.getByRole("button", { name, exact: true });
const menu = (page) => page.locator(".jsy-shell").getByRole("navigation", { name: "Pages" });
const search = (page) => page.getByRole("combobox", { name: "Find a page" });
const said = (page) => page.locator("#said").textContent();
const focus = (page) =>
  page.evaluate(() =>
    document.activeElement === document.body
      ? "nothing"
      : document.activeElement.textContent.trim() || document.activeElement.role,
  );
// The list of suggestions is a popover too and may stay open.
const covered = (page) =>
  page.evaluate(() => document.querySelectorAll("[jsyFolded]:popover-open").length);

export const checks = {
  async "a lost connection stands above the whole app and takes no room before and after"({
    page,
    open,
    context,
  }) {
    for (const size of [wide, narrow]) {
      await page.setViewportSize(size);
      await open("/shell");
      const measure = () =>
        page.evaluate(() => {
          const box = (name) =>
            document.querySelector(`.jsy-shell ${name}`).getBoundingClientRect();
          const [shell] = document.querySelectorAll(".jsy-shell");
          const banner = box(".jsy-shell__banner");
          const from = shell.getBoundingClientRect().top;
          return {
            banner: [banner.top - from, banner.width, banner.height].map(Math.round),
            wide: shell.clientWidth,
            header: Math.round(box(".jsy-shell__header").top - from),
            text: Math.round(box("#said").top - box(".jsy-shell__content").top),
          };
        });
      const before = await measure();
      assert.deepEqual([before.banner[2], before.header], [0, 0]);
      await context.setOffline(true);
      await page.locator(".jsy-shell .jsy-notice--warning").waitFor();
      const lost = await measure();
      assert.deepEqual(lost.banner.slice(0, 2), [0, lost.wide]);
      assert.ok(lost.banner[2] > 40, `The message is ${lost.banner[2]} px high`);
      assert.equal(lost.header, lost.banner[2], "The header begins where the message ends");
      assert.equal(lost.text, before.text, "The page keeps its distance");
      await context.setOffline(false);
      await page.locator(".jsy-shell .jsy-notice--success").waitFor();
      await page.locator(".jsy-shell .jsy-notice").waitFor({ state: "detached", timeout: 8000 });
      assert.deepEqual(await measure(), before);
    }
  },
  async "the menu of the shell folds away and closes behind a link"({ page, open }) {
    await page.setViewportSize(wide);
    await open("/shell");
    await menu(page).waitFor();
    assert.equal(await button(page, "Menu").isVisible(), false);
    await page.setViewportSize(narrow);
    await menu(page).waitFor({ state: "hidden" });
    await button(page, "Menu").click();
    await page.getByText("above the page").waitFor();
    // Tab goes on from the button into the menu, first to its cross.
    await page.keyboard.press("Tab");
    await is(() => focus(page), "Close menu");
    await page.keyboard.press("Tab");
    await is(() => focus(page), "Stations");
    await page.keyboard.press("Escape");
    await page.getByText("in its place").waitFor();
    await is(() => focus(page), "Menu");
    await button(page, "Menu").click();
    const tab = await newTab(menu(page).getByRole("link", { name: "Trends" }));
    await tab.close();
    assert.equal(await covered(page), 1, "Another tab leaves the menu open");
    await menu(page).getByRole("link", { name: "Trends" }).click();
    await menu(page).waitFor({ state: "hidden" });
    assert.match(page.url(), /#trends$/);
    await button(page, "Menu").click();
    await button(page, "Sign out").click();
    await is(() => said(page), "sent");
    await is(() => covered(page), 0);
  },
  async "the shell keeps the focus when the window changes its size"({ page, open }) {
    await page.setViewportSize(narrow);
    await open("/shell");
    await button(page, "Menu").click();
    await menu(page).getByRole("link", { name: "Rounds" }).focus();
    await page.setViewportSize(wide);
    await is(() => covered(page), 0);
    await is(() => focus(page), "Rounds");
    await page.setViewportSize(narrow);
    await is(() => focus(page), "Menu");
    await button(page, "Search").click();
    await search(page).fill("tre");
    await page.setViewportSize(wide);
    await is(() => covered(page), 0);
    await is(() => focus(page), "combobox");
    assert.equal(await search(page).inputValue(), "tre");
  },
  async "the folded menu closes with its own button, and the window can grow meanwhile"({
    page,
    open,
  }) {
    await page.setViewportSize(narrow);
    await open("/shell");
    await button(page, "Menu").click();
    await button(page, "Close menu").click();
    await menu(page).waitFor({ state: "hidden" });
    await is(() => focus(page), "Menu");
    // With room the cross goes. The first page of the menu takes the focus.
    await button(page, "Menu").click();
    await button(page, "Close menu").focus();
    await page.setViewportSize(wide);
    await is(() => covered(page), 0);
    await is(() => focus(page), "Stations");
    // The menu was closed long ago, so another size of the window takes the focus from nobody.
    await page.setViewportSize(narrow);
    await button(page, "Menu").click();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await is(() => focus(page), "Menu");
    await button(page, "Stay here").focus();
    await page.setViewportSize(wide);
    await is(() => button(page, "Menu").isVisible(), false);
    await page.setViewportSize(narrow);
    await is(() => button(page, "Menu").isVisible(), true);
    await page.waitForTimeout(100);
    await is(() => focus(page), "Stay here");
    // A button inside that comes first in the page is not the one that opens it.
    await button(page, "Open late").click();
    await is(() => covered(page), 1);
    await page.setViewportSize(wide);
    await is(() => covered(page), 0);
  },
  async "a search whose words stay keeps the focus where the browser takes it away"({
    page,
    open,
  }) {
    await page.setViewportSize(narrow);
    await open("/shell");
    // Safari 17 gives it to the sign outside, which goes in the same moment.
    await page.evaluate(() => {
      const hide = HTMLElement.prototype.hidePopover;
      HTMLElement.prototype.hidePopover = function () {
        hide.call(this);
        document.activeElement?.blur();
      };
    });
    await button(page, "Search").click();
    await search(page).fill("tides");
    await page.keyboard.press("Enter");
    await is(() => said(page), "searched tides");
    await is(() => covered(page), 0);
    await is(() => focus(page), "combobox");
  },
  async "the search of the shell opens ready and closes with its cross, Escape, a choice and Enter"({
    page,
    open,
  }) {
    await page.setViewportSize(narrow);
    await open("/shell");
    const cross = button(page, "Clear and close the search");
    await button(page, "Search").click();
    await is(() => focus(page), "combobox");
    await cross.click();
    await is(() => focus(page), "Search");
    await button(page, "Search").click();
    await search(page).fill("log");
    await page.getByRole("option", { name: "Log" }).waitFor();
    // The first Escape closes the list, the next one the search.
    await page.keyboard.press("Escape");
    await page.getByRole("option", { name: "Log" }).waitFor({ state: "hidden" });
    assert.equal(await search(page).inputValue(), "log");
    await page.keyboard.press("Escape");
    await is(() => covered(page), 0);
    await is(() => focus(page), "Search");
    await button(page, "Search").click();
    assert.equal(await search(page).inputValue(), "");
    await search(page).fill("log");
    await page.getByRole("option", { name: "Log" }).click();
    await is(() => said(page), "chosen log");
    await is(() => covered(page), 0);
    await is(() => focus(page), "Search");
    // The words did their work, so the sign is back.
    await button(page, "Search").click();
    assert.equal(await search(page).inputValue(), "");
    // Without words there is nothing to send, so the search stays.
    await search(page).fill("");
    await page.keyboard.press("Enter");
    assert.equal(await covered(page), 1);
    await search(page).fill("tides");
    await page.keyboard.press("Enter");
    await is(() => said(page), "searched tides");
    await is(() => covered(page), 0);
    // The words stay in view after a search. Both ways to empty the field lead back to the sign.
    await is(() => focus(page), "combobox");
    await button(page, "Clear the search").click();
    await is(() => focus(page), "Search");
    await button(page, "Search").click();
    await search(page).fill("tides");
    await cross.click();
    await is(() => covered(page), 0);
    await is(() => focus(page), "Search");
    await button(page, "Search").click();
    await search(page).fill("tides");
    await page.keyboard.press("Enter");
    await is(() => covered(page), 0);
    await page.keyboard.press("Escape");
    await is(() => focus(page), "Search");
    // With room the cross only empties the field.
    await page.setViewportSize(wide);
    await search(page).fill("log");
    await button(page, "Clear the search").click();
    await is(() => focus(page), "combobox");
  },
};
