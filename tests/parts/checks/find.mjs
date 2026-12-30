import assert from "node:assert/strict";
import { drawn, is, isNot } from "../../runner.mjs";

const until = (page, check, argument) => page.waitForFunction(check, argument);
const text = (page, selector) => page.locator(selector).textContent();
const reads = (page, selector, wanted) =>
  until(page, ([name, value]) => document.querySelector(name)?.textContent.trim() === value, [
    selector,
    wanted,
  ]);
const focused = (page) =>
  page.evaluate(
    () =>
      document.activeElement.id ||
      document.activeElement.ariaLabel ||
      document.activeElement.textContent.trim(),
  );
const search = (page) => page.getByRole("combobox", { name: "Search the harbour" });
const option = (page, name) => page.getByRole("option", { name });
/** The option that Enter opens now. */
const active = (page) =>
  page.evaluate(() =>
    document
      .getElementById(document.activeElement.getAttribute("aria-activedescendant"))
      ?.textContent.trim(),
  );
const box = (page, id) => page.getByRole("checkbox", { name: `Select Report ${id}`, exact: true });
const bar = (page) => page.getByRole("region", { name: "Selected reports" });
const phone = { width: 390, height: 844 };

export const checks = {
  async "pages with search, rows and a header come alive without a second drawing"({ page, open }) {
    for (const path of ["/find", "/rows", "/header"]) {
      await open(path);
      await is(async () => page.evaluate(() => document.querySelector("main h1").fromServer), true);
      const twice = await page.evaluate(() => {
        const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
        return ids.filter((id, index) => ids.indexOf(id) !== index);
      });
      assert.deepEqual(twice, [], `${path} has an ID twice`);
    }
  },

  async "search suggests while someone types and says the number once"({ page, open }) {
    await open("/find");
    await search(page).click();
    await page.keyboard.type("pier");
    await option(page, "Outer pier").waitFor();
    await is(async () => page.locator("#field mark").textContent(), "pier");
    await is(async () => option(page, "Far page").count(), 0);
    await reads(page, "#field output", "1 result");
    await is(async () => focused(page), await search(page).getAttribute("id"));
    await page.keyboard.press("Escape");
    await is(async () => option(page, "Outer pier").count(), 0);
    await is(async () => search(page).inputValue(), "pier");
    await page.keyboard.press("Escape");
    await is(async () => search(page).inputValue(), "");
  },
  async "an answer to earlier words never shows"({ page, open }) {
    await open("/find");
    await search(page).fill("slow");
    await reads(page, "#asked", "1");
    await search(page).fill("pier");
    await option(page, "Outer pier").waitFor();
    await is(async () => text(page, "#stopped"), "1");
    await page.waitForTimeout(900);
    await is(async () => option(page, "South quay").count(), 0);
  },
  async "an unfinished word of another script waits"({ page, open }) {
    await open("/find");
    const send = (type) =>
      search(page).evaluate((field, name) => {
        field.value = "pier";
        field.dispatchEvent(
          name === "input"
            ? new InputEvent("input", { isComposing: true, bubbles: true })
            : new CompositionEvent(name, { bubbles: true }),
        );
      }, type);
    await search(page).focus();
    await send("input");
    await page.waitForTimeout(400);
    await is(async () => text(page, "#asked"), "0");
    await send("compositionend");
    await option(page, "Outer pier").waitFor();
  },
  async "the Enter that ends a word of another script does nothing else"({ page, open }) {
    // Safari has called the word finished by then, so only the number 229 tells this key apart.
    const enter = (field, number) =>
      field.evaluate((it, keyCode) => {
        const init = { key: "Enter", code: "Enter", keyCode, bubbles: true, cancelable: true };
        const event = new KeyboardEvent("keydown", init);
        it.dispatchEvent(event);
        return { number: event.keyCode, used: event.defaultPrevented };
      }, number);
    const parcel = page.getByRole("option", { name: "Parcel 77", exact: true });
    const pier = async () => {
      await option(page, "Outer pier").waitFor();
      await page.keyboard.press("ArrowDown");
    };
    const fields = {
      "/find": [() => search(page), "pier", pier],
      "/tags": [() => page.locator("jsy-tag-field .jsy-tag-field__input").first(), "pier"],
      "/forms": [
        () => page.getByRole("combobox", { name: "Parcel" }),
        "Parcel 77",
        () => parcel.waitFor(),
      ],
      "/editor": [() => page.locator("jsy-editor#report textarea"), "- pier"],
      "/long": [() => page.getByRole("textbox", { name: "Search the table" }), "pier"],
    };
    for (const [path, [field, words, ready]] of Object.entries(fields)) {
      await open(path);
      await field().click();
      await page.keyboard.type(words);
      await ready?.();
      assert.deepEqual(await enter(field(), 229), { number: 229, used: false }, path);
      assert.deepEqual(await enter(field(), 13), { number: 13, used: true }, path);
    }
  },
  async "Enter opens all results and the words come back as a recent search"({ page, open }) {
    await open("/find");
    await search(page).click();
    await page.keyboard.type("pier");
    await page.keyboard.press("Enter");
    await reads(page, "#said", "searched pier");
    await page.waitForURL("**/find?q=pier");
    await page.reload();
    await page.locator("html[data-ready]").waitFor();
    await search(page).click();
    await page.keyboard.press("ArrowDown");
    await is(async () => active(page), "pier");
    await page.keyboard.press("Enter");
    await is(async () => search(page).inputValue(), "pier");
    await option(page, "Outer pier").waitFor();
    await page.getByRole("button", { name: "Clear the search" }).click();
    await page.getByRole("button", { name: "Clear recent searches" }).click();
    await is(async () => option(page, "pier").count(), 0);
    await is(async () => focused(page), await search(page).getAttribute("id"));
  },
  async "a search without a match goes on to the page with all results"({ page, open }) {
    await open("/find");
    const field = page.locator("#field");
    await search(page).fill("pier");
    await field.getByRole("button", { name: "All results for “pier”" }).waitFor();
    await is(async () => field.getByText("Choose", { exact: true }).count(), 1);
    await search(page).fill("zzz");
    const on = field.getByRole("button", { name: "Search everything for “zzz”" });
    await on.waitFor();
    // Nothing to choose, so no keys for it.
    await is(async () => field.getByText("Choose", { exact: true }).count(), 0);
    await on.click();
    await reads(page, "#said", "searched zzz");
  },
  async "below the list stands a line only when it says something"({ page, open }) {
    await open("/find");
    // This one leads to no page with all results, so only the keys can stand there.
    const here = page.getByRole("combobox", { name: "Search here" });
    const line = page.locator("#inline .jsy-search__footer");
    const mouse = await page.evaluate(
      () => matchMedia("(hover: hover) and (pointer: fine)").matches,
    );
    await here.focus();
    await page.locator("#inline").getByRole("option").first().waitFor();
    await is(() => line.isVisible(), mouse);
    await here.fill("zzz");
    await is(() => page.locator("#inline").getByRole("option").count(), 0);
    await is(() => line.isVisible(), false);
  },
  async "on a phone the list ends without an empty line"({ page, open }) {
    await page.setViewportSize({ width: 390, height: 844 });
    await open("/find");
    await page.getByRole("combobox", { name: "Search here" }).focus();
    await page.locator("#inline").getByRole("option").first().waitFor();
    await is(() => page.evaluate(() => matchMedia("(pointer: coarse)").matches), true);
    await is(() => page.locator("#inline .jsy-search__footer").isVisible(), false);
    // With a way to every result the line is there.
    await search(page).fill("pier");
    await page.locator("#field").getByRole("button", { name: "All results for “pier”" }).waitFor();
  },
  async "a search that failed keeps the words and tries again"({ page, open }) {
    await open("/find");
    await search(page).fill("fail");
    await page.locator("#field").getByText("The search did not answer").waitFor();
    await page.locator("#field").getByRole("button", { name: "Try again" }).click();
    await reads(page, "#asked", "2");
    await is(async () => search(page).inputValue(), "fail");
  },
  async "the arrows pass what is not available and open the rest of a group"({ page, open }) {
    await open("/find");
    await page.getByRole("combobox", { name: "Search here" }).focus();
    await page.keyboard.press("ArrowDown");
    await is(async () => active(page), "North basin");
    await page.keyboard.press("ArrowDown");
    await is(async () => active(page), "Show all 5");
    await page.keyboard.press("Enter");
    await option(page, "Outer pier").waitFor();
    await is(async () => active(page), "South quay");
    await page.keyboard.press("Enter");
    await reads(page, "#said", "chosen 2");
  },

  async "commands open with the keys, run and give the focus back"({ page, open }) {
    await open("/find");
    const dialog = page.getByRole("dialog", { name: "Go to or do" });
    await page.locator("#open").focus();
    await page.keyboard.press("Control+k");
    await dialog.waitFor();
    // The button and the field that it opens show the same sign.
    const signs = await page.evaluate(() =>
      ["#open svg", "dialog[open] .jsy-search__field svg"].map(
        (place) => document.querySelector(place).innerHTML,
      ),
    );
    assert.equal(signs[0], signs[1]);
    await page.keyboard.type("question");
    await option(page, "Ask in a dialog").waitFor();
    await is(async () => active(page), "Ask in a dialog");
    await page.keyboard.press("Enter");
    await reads(page, "#said", "ask");
    await dialog.waitFor({ state: "hidden" });
    await is(async () => focused(page), "open");
    await page.keyboard.press("Enter");
    await dialog.waitFor();
    assert.equal(
      await dialog.getByRole("combobox").inputValue(),
      "",
      "The old words are still there",
    );
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await is(async () => focused(page), "open");
    await page.keyboard.press("Alt+n");
    await reads(page, "#said", "report");
  },
  async "the keys of a text editor stay with the editor"({ page, open }) {
    await open("/find");
    await page.locator("#editor").focus();
    await page.keyboard.press("Control+k");
    await reads(page, "#said", "link");
    await is(async () => page.locator("dialog[open]").count(), 0);
    await page.locator("#plain").focus();
    await page.keyboard.press("Control+k");
    await page.getByRole("dialog", { name: "Go to or do" }).waitFor();
  },
  async "a search without a result says so once"({ page, open }) {
    await open("/find");
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "Go to or do" });
    await dialog.getByRole("combobox").fill("zzz");
    const shown = () =>
      dialog.evaluate(
        (node) =>
          [...node.querySelectorAll("strong, .jsy-search__footer")].filter((line) =>
            line.textContent.includes("Nothing found for “zzz”"),
          ).length,
      );
    await is(shown, 1);
    // A screen reader hears it all the same.
    await is(() => dialog.locator("output").textContent(), "Nothing found for “zzz”");
    await dialog.getByRole("combobox").fill("data");
    await is(() => dialog.locator(".jsy-search__footer > span").first().textContent(), "1 result");
  },
  async "a page reached from the commands opens and the dialog is gone"({ page, open }) {
    await open("/find");
    await page.keyboard.press("Control+k");
    await page.keyboard.type("rows");
    await option(page, "Data").waitFor();
    await page.keyboard.press("Enter");
    await page.waitForURL("**/data");
    await is(async () => page.locator("dialog:modal").count(), 0);
  },

  async "filters come from the address and go back into it"({ page, open }) {
    await open("/find?kind=film&q=x");
    await is(async () => page.locator("#entries li").count(), 1);
    await page.getByRole("button", { name: /^Kind/ }).click();
    await page.getByRole("checkbox", { name: /^Articles/ }).check();
    await page.waitForURL("**/find?q=x&kind=film&kind=article");
    await reads(page, ".jsy-filter-bar__count", "3 results");
    await reads(page, "jsy-filter-bar output", "3 results");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Year/ }).click();
    await page.getByRole("radio", { name: /^2025/ }).check();
    await reads(page, ".jsy-filter-bar__count", "1 result");
    await page.getByRole("radio", { name: "Any year" }).check();
    await reads(page, ".jsy-filter-bar__count", "3 results");
  },
  async "removing filters keeps the focus in the bar"({ page, open }) {
    await open("/find?kind=film&kind=article&year=2026");
    await page.getByRole("button", { name: "Remove Films" }).focus();
    await page.keyboard.press("Enter");
    await until(page, () => document.activeElement.ariaLabel === "Remove Articles");
    await page.getByRole("button", { name: "Clear all" }).focus();
    await page.keyboard.press("Enter");
    await until(page, () => document.activeElement.matches(".jsy-filter-bar__count"));
    await is(async () => page.locator("#entries li").count(), 3);
    await is(async () => page.getByRole("group", { name: "Active filters" }).count(), 0);
  },
  async "on a phone the filters open in a drawer"({ page, open }) {
    await page.setViewportSize(phone);
    await open("/find");
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Filters" });
    await drawer.getByRole("checkbox", { name: /^Films/ }).check();
    await drawer.getByRole("button", { name: "Show 1 result" }).click();
    await drawer.waitFor({ state: "hidden" });
    await until(page, () => document.activeElement.matches(".jsy-filter-bar__count"));
    await page.getByRole("button", { name: /^Filters/ }).click();
    await drawer.waitFor();
    await page.setViewportSize({ width: 1280, height: 900 });
    await drawer.waitFor({ state: "hidden" });
    await until(page, () => document.activeElement.matches(".jsy-filter-bar__count"));
    await page.getByRole("button", { name: /^Kind/ }).waitFor();
  },

  async "more entries arrive and reading goes on at the first new one"({ page, open }) {
    await open("/rows");
    const more = page.getByRole("button", { name: "Show more" });
    await more.focus();
    for (const [first, shown] of [
      ["Entry 4", 6],
      ["Entry 7", 9],
      ["Entry 10", 12],
    ]) {
      await more.focus();
      await page.keyboard.press("Enter");
      await until(page, (name) => document.activeElement.textContent.trim() === name, first);
      await reads(page, ".jsy-more__count", `${shown} of 12`);
    }
    await is(async () => more.count(), 0);
  },
  async "only entries that someone asked for are announced"({ page, open }) {
    await open("/rows");
    const said = () => page.locator("jsy-load-more output").textContent();
    const marked = () => page.locator("#log .jsy-more-entry").count();
    await page.locator("#unfilter").click();
    await reads(page, ".jsy-more__count", "6 of 12");
    await drawn(page);
    assert.deepEqual([await said(), await marked()], ["", 0]);
    await page.getByRole("button", { name: "Show more" }).click();
    await is(said, "3 more entries");
    await reads(page, ".jsy-more__count", "9 of 12");
    // Whoever goes back to a filter and clears it again has asked for nothing.
    await page.locator("#unfilter").click();
    await reads(page, ".jsy-more__count", "6 of 12");
    await drawn(page);
    await is(marked, 0);
  },
  async "entries that did not arrive can be asked for again"({ page, open }) {
    await open("/rows");
    await page.locator("#answer").selectOption("fail");
    await page.getByRole("button", { name: "Show more" }).click();
    const again = page.getByRole("button", { name: "Try again" });
    await again.waitFor();
    await is(async () => focused(page), "Try again");
    await page.locator("#answer").selectOption("quick");
    await again.click();
    await reads(page, ".jsy-more__count", "6 of 12");
  },
  async "loading near the end stops so that the footer can be reached"({ page, open }) {
    await open("/rows");
    await page.locator("#automatic").click();
    await reads(page, ".jsy-more__count", "9 of 12");
    await page.waitForTimeout(600);
    await is(async () => page.locator("#log li").count(), 9);
    await is(async () => focused(page), "automatic");
    await page.locator("#footer").click({ trial: true });
  },

  async "Shift takes every row between two ticks"({ page, open }) {
    await open("/rows");
    await box(page, 1).click();
    await box(page, 5).click({ modifiers: ["Shift"] });
    await bar(page).getByText("4 selected").waitFor();
    await is(async () => box(page, 3).isChecked(), false, "A row that is not available was taken");
    const all = page.getByRole("checkbox", { name: "Select all shown" });
    await is(async () => all.evaluate((node) => node.indeterminate), true);
    await page.locator("#turn").click();
    await is(async () => box(page, 5).isChecked(), true);
    await is(async () => box(page, 6).isChecked(), false);
  },
  async "rows are ticked with the keyboard alone"({ page, open }) {
    await open("/rows");
    await box(page, 1).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await is(async () => focused(page), "Select Report 4");
    await page.keyboard.press("Shift+Space");
    await reads(page, "#chosen", "3");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Space");
    await reads(page, "#chosen", "2");
  },
  async "every match is chosen, also on pages that are not open"({ page, open }) {
    await open("/rows");
    await page.getByRole("checkbox", { name: "Select all shown" }).click();
    await bar(page).getByRole("button", { name: "Select all 40" }).click();
    await bar(page).getByText("40 selected").waitFor();
    await is(async () => focused(page), "Clear");
    await page.locator("#page").click();
    await box(page, 21).click();
    await bar(page).getByText("39 selected").waitFor();
    await bar(page).getByText("20 not shown here").waitFor();
    await bar(page).getByRole("button", { name: "Clear" }).click();
    await bar(page).waitFor({ state: "hidden" });
    await is(async () => focused(page), "Select Report 21");
  },
  async "the focus stays in the list when its rows are deleted"({ page, open }) {
    await open("/rows");
    await box(page, 2).click();
    await page.locator("#delete").click();
    await box(page, 2).waitFor({ state: "detached" });
    await until(page, () => document.activeElement.ariaLabel === "Select all shown");
  },
  async "a message stands above the bar, also with large letters"({ page, open }) {
    await open("/rows");
    const height = () =>
      page.evaluate(
        () =>
          // The first message brings its place with it.
          document
            .querySelector(".jsy-toast-region--viewport")
            ?.style.getPropertyValue("--jsy-bars-height") ?? "",
      );
    const gap = () =>
      page.evaluate(() => {
        const [message, bar] = [
          ".jsy-toast-region .jsy-notice",
          "#reports .jsy-selection__bar",
        ].map((name) => document.querySelector(name).getBoundingClientRect());
        return Math.round(bar.top - message.bottom);
      });
    await is(height, "");
    await page.locator("#tell").evaluate((button) => button.click());
    await page.getByText("A station is late").first().waitFor();
    await is(height, "0px");
    await box(page, "1").check();
    await bar(page).waitFor();
    await until(page, () => {
      const [message, bar] = [".jsy-toast-region .jsy-notice", "#reports .jsy-selection__bar"].map(
        (name) => document.querySelector(name).getBoundingClientRect(),
      );
      return bar.height > 0 && message.bottom < bar.top;
    });
    assert.ok((await gap()) < 40, "It stands close to the bar");
    // Larger letters make the bar higher, and the message moves up with it.
    const before = await height();
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    await isNot(height, before);
    await until(page, () => {
      const [message, bar] = [".jsy-toast-region .jsy-notice", "#reports .jsy-selection__bar"].map(
        (name) => document.querySelector(name).getBoundingClientRect(),
      );
      return message.bottom < bar.top && message.top > 0;
    });
    // Nothing is measured or written once the message is gone.
    await page.locator("#quiet").evaluate((button) => button.click());
    await is(height, "");
  },

  async "the bar never covers the row with the focus"({ page, open }) {
    await page.setViewportSize({ width: 1280, height: 500 });
    await open("/rows");
    await box(page, 1).click();
    for (let step = 0; step < 14; step++) {
      await page.keyboard.press("ArrowDown");
      await until(page, () => {
        const edge = document.querySelector("#reports .jsy-selection__bar").getBoundingClientRect();
        const row = document.activeElement.getBoundingClientRect();
        return row.bottom <= edge.top || row.top >= edge.bottom;
      });
    }
  },
  async "a tray collects what someone compares"({ page, open }) {
    await open("/rows");
    await page.locator("#compare-0").click();
    await page.locator("#compare-1").click();
    const tray = page.getByRole("region", { name: "Stations to compare" });
    await tray.getByText("Room for one more").waitFor();
    await tray.getByRole("button", { name: "Remove North basin" }).click();
    await until(page, () => document.activeElement.ariaLabel === "Remove Harbour entrance");
    await is(async () => page.locator("#compare-0").getAttribute("aria-pressed"), "false");
    await page.keyboard.press("Enter");
    await tray.waitFor({ state: "hidden" });
    await until(page, () => document.activeElement.id === "compare-1");
  },

  async "the sections of the header open, close and lead somewhere"({ page, open }) {
    await open("/header");
    const header = page.locator("header[jsySiteHeader]");
    const stations = header.locator("summary", { hasText: "Stations" });
    await stations.click();
    const here = header.getByRole("link", { name: "This page" });
    await here.waitFor();
    await is(async () => here.getAttribute("aria-current"), "page");
    await page.keyboard.press("Escape");
    await here.waitFor({ state: "hidden" });
    await is(async () => focused(page), "Stations");
    await stations.click();
    await header.locator("summary", { hasText: "Guides" }).click();
    await here.waitFor({ state: "hidden" });
    await page.mouse.click(600, 800);
    await header.getByRole("link", { name: "Forms" }).waitFor({ state: "hidden" });
    await stations.click();
    await header.getByRole("link", { name: "Data" }).click();
    await page.waitForURL("**/data");
  },
  async "the header leaves on the way down and is back on the way up"({ page, open }) {
    await open("/header");
    const visible = (wanted) =>
      until(
        page,
        (value) =>
          document.querySelector("header[jsySiteHeader]").getBoundingClientRect().bottom > 1 ===
          value,
        wanted,
      );
    await page.mouse.move(600, 500);
    await page.mouse.wheel(0, 900);
    await visible(false);
    await page.mouse.wheel(0, -200);
    await visible(true);
    await page.mouse.wheel(0, 600);
    await visible(false);
    await page.locator("#account").focus();
    await visible(true);
  },
  async "the search takes over the header and gives the row back"({ page, open }) {
    await open("/header");
    const opener = page.getByRole("button", { name: "Search", exact: true }).first();
    const field = page.getByRole("searchbox", { name: "Search this site" });
    await opener.click();
    await until(page, () => document.activeElement.type === "search");
    await page.getByRole("button", { name: "Cancel" }).click();
    await field.waitFor({ state: "hidden" });
    await is(async () => focused(page), "Search");
    await opener.click();
    await field.fill("tide");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/header?q=tide");
    await field.waitFor({ state: "hidden" });
  },
  async "on a phone the menu keeps the focus inside and returns it"({ page, open }) {
    await page.setViewportSize(phone);
    await open("/header");
    const opener = page.getByRole("button", { name: "Menu", exact: true });
    const menu = page.getByRole("dialog", { name: "Menu" });
    await opener.click();
    await menu.waitFor();
    await is(async () => focused(page), "Close the menu");
    for (let step = 0; step < 12; step++) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(
        () =>
          document.activeElement === document.body ||
          !!document.activeElement.closest(".jsy-masthead__menu"),
      );
      assert.ok(inside, `Tab left the menu for ${await focused(page)}`);
    }
    await menu.locator("#foot").waitFor();
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    await is(async () => focused(page), "Menu");
    // Tab goes on to the bar of the browser from the last link. Then nothing in the page has the focus.
    await opener.click();
    await is(async () => focused(page), "Close the menu");
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    await is(async () => focused(page), "Menu");
    await opener.click();
    await menu.getByRole("link", { name: "Far page" }).click();
    await page.waitForURL("**/far");
    await is(async () => page.locator("[inert]").count(), 0);
  },
  async "Tab stays in the menu also before the browser says that it is open"({ page, open }) {
    await page.setViewportSize(phone);
    await open("/header");
    // A busy browser sends this event many keys later. Here it never arrives.
    await page.evaluate(() =>
      addEventListener("toggle", (event) => event.stopImmediatePropagation(), true),
    );
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await is(async () => focused(page), "Close the menu");
    await is(() => page.locator("#last").evaluate((it) => !!it.closest("[inert]")), true);
    await page.keyboard.press("Escape");
    await is(async () => focused(page), "Menu");
    await is(() => page.locator("[inert]").count(), 0);
  },
  async "a wider window ends the menu and the page wakes up"({ page, open }) {
    await page.setViewportSize(phone);
    await open("/header");
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.getByRole("dialog", { name: "Menu" }).waitFor();
    await page.setViewportSize({ width: 1280, height: 900 });
    await until(page, () => !document.querySelector("[inert], .jsy-masthead__menu:popover-open"));
    await isNot(async () => page.evaluate(() => document.activeElement.tagName), "BODY");
    // Back in a narrow window the links are hidden, so the focus goes to their button.
    await page.setViewportSize(phone);
    await is(async () => focused(page), "Menu");
  },
};
