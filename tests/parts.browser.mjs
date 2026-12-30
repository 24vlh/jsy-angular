// Uses every part of tests/parts in a browser. The pages were rendered on a server before.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import {
  copying,
  copyRights,
  fingers,
  groups,
  is,
  isNot,
  phone,
  runCases,
  serve,
} from "./runner.mjs";

const { origin, close } = await serve(process.env.PARTS_ROOT ?? "dist/parts/browser");

const text = (page, selector) => page.locator(selector).textContent();
const focused = (page) =>
  page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent?.trim());
const until = (page, check, argument) => page.waitForFunction(check, argument);
const draft = async (page) => JSON.parse(await text(page, "#draft"));
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
/** Points at a message that leaves soon. A busy computer can be too late for one, so another comes. */
async function point(message, show) {
  for (let more = 4; ; more--) {
    await show();
    try {
      return await message.hover({ timeout: 1400 });
    } catch (error) {
      if (!more) throw error;
      await message.waitFor({ state: "detached" });
    }
  }
}

const checks = {
  async "server pages are taken over, not built again"({ page, open }) {
    for (const path of ["/", "/actions", "/forms", "/data", "/far"]) {
      await open(path);
      await is(
        () => page.evaluate(() => document.querySelector("main h1").fromServer),
        true,
        `${path} was built again`,
      );
      const twice = await page.evaluate(() => {
        const ids = [...document.querySelectorAll("[id]")].map((node) => node.id);
        return ids.filter((id, index) => ids.indexOf(id) !== index);
      });
      assert.deepEqual(twice, [], `${path} has an ID twice`);
    }
  },

  async "hint with the pointer"({ page, open }) {
    await open("/actions");
    const hint = page.getByRole("tooltip");
    await page.locator("#hint").hover();
    await hint.filter({ hasText: "Removes" }).waitFor();
    const [target, note] = await Promise.all([
      page.locator("#hint").boundingBox(),
      hint.filter({ hasText: "Removes" }).boundingBox(),
    ]);
    assert.ok(
      note.y + note.height <= target.y || note.y >= target.y + target.height,
      `The hint covers its button: ${JSON.stringify([target, note])}`,
    );
    // At the edge of the window it moves inside, but stays beside its button.
    assert.ok(note.x >= 0 && note.x < target.x + target.width && note.x + note.width > target.x);
    // The next one does not wait for its half second. The page measures that, not this script.
    await page.evaluate(() => {
      const next = document.querySelector("#next-hint");
      next.addEventListener("pointerenter", (event) => (window.entered = event.timeStamp));
      const shown = (event) => (window.waited ??= event.timeStamp - window.entered);
      next.nextElementSibling.addEventListener("beforetoggle", shown);
    });
    await page.locator("#next-hint").hover();
    await hint.filter({ hasText: "Keeps" }).waitFor();
    const waited = await page.evaluate(() => window.waited);
    assert.ok(waited < 400, `The next hint came after ${waited} ms`);
    await is(() => page.locator(":popover-open").count(), 1);
    await page.mouse.move(700, 850);
    await until(page, () => !document.querySelector(":popover-open"));
  },
  async "hint with the keyboard, also in a dialog"({ page, open }) {
    await open("/actions");
    const target = page.getByRole("button", {
      name: "Delete",
      exact: true,
      description: "Removes the file for everyone",
    });
    await target.waitFor();
    await page.locator("#teal").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await is(() => focused(page), "hint");
    await until(page, () => document.querySelector(":popover-open"));
    await page.keyboard.press("Escape");
    await is(() => page.locator(":popover-open").count(), 0);
    await page.locator("#open").click();
    await page.locator("#dialog:modal").waitFor();
    await page.locator("#file").focus();
    await page.keyboard.press("Tab");
    await until(
      page,
      () => document.querySelector(":popover-open")?.textContent === "Inside a dialog",
    );
    await page.keyboard.press("Escape");
    await is(() => page.locator(":popover-open").count(), 0);
    await is(() => page.locator("#dialog[open]").count(), 1, "Escape closed the dialog too");
    await page.keyboard.press("Escape");
    await until(page, () => !document.querySelector("#dialog[open]"));
    await is(() => focused(page), "open");
  },
  async "hint with a long press"({ page, open }) {
    await open("/actions");
    const box = await page.locator("#hint").boundingBox();
    const touch = await fingers(page);
    // Unlike a tap of Playwright, a raw touch does not wait until the page can take it.
    await touch("touchStart", { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await until(page, () =>
      document.querySelector(":popover-open")?.textContent.startsWith("Removes"),
    );
    await touch("touchEnd");
  },
  async "the first page stands still, and the next one moves in"({ page, open }) {
    // While a page moves, every press lands on the document and gets lost.
    await page.addInitScript(() => {
      const move = Document.prototype.startViewTransition;
      window.moves = 0;
      Document.prototype.startViewTransition = function (...change) {
        window.moves += 1;
        return move.apply(this, change);
      };
    });
    const moves = () => page.evaluate(() => window.moves);
    await open("/actions");
    assert.equal(await moves(), 0);
    await page.getByRole("link", { name: "Data" }).click();
    await page.getByRole("heading", { level: 1, name: "Data" }).waitFor();
    assert.equal(await moves(), 1);
  },
  async "a press counts while the next page arrives"({ page, open }) {
    await open("/actions");
    await page.evaluate(() => {
      // Slow enough that the press below always comes in between.
      for (const { style } of [document.documentElement, document.body])
        style.setProperty("--jsy-motion-duration-page", "20s");
    });
    await page.getByRole("link", { name: "Data" }).click();
    await page.getByRole("heading", { level: 1, name: "Data" }).waitFor();
    const opacity = () =>
      page.evaluate(() =>
        Number(getComputedStyle(document.querySelector("main .jsy-motion-view")).opacity),
      );
    assert.ok((await opacity()) < 1, "The new page is still on its way");
    const at = await page.locator("#teal").boundingBox();
    // A raw press. A click of Playwright would wait until the button can take it.
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    await is(() => page.evaluate(() => document.body.dataset.jsyTheme), "teal");
    assert.ok((await opacity()) < 1, "The press did not wait for the end");
    await page.locator("#reset-display").evaluate((button) => button.click());
  },

  async "popover opens at its button and gives focus back"({ page, open }) {
    await open("/actions");
    const opener = page.locator("#popover");
    await opener.click();
    const panel = page.getByRole("dialog", { name: "Datum" });
    await panel.waitFor();
    await is(() => opener.getAttribute("aria-expanded"), "true");
    const [from, to] = await Promise.all([opener.boundingBox(), panel.boundingBox()]);
    assert.ok(
      Math.abs(to.y - from.y - from.height) < 40 || Math.abs(from.y - to.y - to.height) < 40,
      `The popover is far from its button: ${JSON.stringify([from, to])}`,
    );
    assert.ok(Math.abs(to.x - from.x) < 300, `Beside: ${JSON.stringify([from, to])}`);
    await page.keyboard.press("Tab");
    await is(() => focused(page), "More");
    await page.keyboard.press("Escape");
    await until(page, () => !document.querySelector(":popover-open"));
    await is(() => focused(page), "popover");
    await is(() => page.locator(".jsy-popover h3").count(), 0);
    await opener.click();
    await panel.waitFor();
    await opener.click();
    await until(page, () => !document.querySelector(":popover-open"));
    await is(() => opener.getAttribute("aria-expanded"), "false");
  },

  async "confirm starts on the safe answer"({ page, open }) {
    await open("/actions");
    await page.locator("#lose").click();
    const dialog = page.getByRole("alertdialog", { name: "Delete the report?" });
    await dialog.waitFor();
    await is(() => focused(page), "Cancel");
    await page.keyboard.press("Escape");
    await until(page, () => document.querySelector("#said").textContent === "lose false");
    await is(() => focused(page), "lose");
    await page.locator("#lose").click();
    await button(dialog, "Delete").click();
    await until(page, () => document.querySelector("#said").textContent === "lose true");
    await is(() => page.locator("jsy-confirm-dialog").count(), 0);
  },
  async "confirm with a word, with work and two at once"({ page, open }) {
    await open("/actions");
    await page.locator("#phrase").click();
    const dialog = page.getByRole("alertdialog");
    await dialog.waitFor();
    await page.keyboard.type("nort");
    await is(() => button(dialog, "Continue").isDisabled(), true);
    await page.keyboard.type("h");
    await is(() => button(dialog, "Continue").isDisabled(), false);
    await page.keyboard.press("Enter");
    await until(page, () => document.querySelector("#said").textContent === "phrase true");

    await page.locator("#fails").click();
    await is(() => focused(page), "Continue");
    const busy = () => button(dialog, "Continue").getAttribute("aria-busy");
    const finish = () => page.locator("#finish").evaluate((node) => node.click());
    await page.keyboard.press("Enter");
    await is(busy, "true");
    // Nobody can leave while the work runs.
    await page.keyboard.press("Escape");
    await finish();
    await dialog.getByRole("alert").filter({ hasText: "did not answer" }).waitFor();
    await is(() => focused(page), "Continue", "Focus was lost while the work ran");
    await page.keyboard.press("Enter");
    await is(busy, "true");
    await finish();
    await until(page, () => document.querySelector("#said").textContent === "fails true");

    await page.locator("#twice").click();
    await page.getByRole("alertdialog", { name: "First?" }).waitFor();
    await is(() => dialog.count(), 1);
    await page.keyboard.press("Enter");
    await page.getByRole("alertdialog", { name: "Second?" }).waitFor();
    await page.keyboard.press("Escape");
    await until(page, () => document.querySelector("#said").textContent === "twice true false");
  },
  async "confirm inside a dialog"({ page, open }) {
    await open("/actions");
    await page.locator("#open").click();
    await page.locator("#inner-ask").click();
    await page.getByRole("alertdialog").waitFor();
    await page.keyboard.press("Escape");
    await until(page, () => document.querySelector("#said").textContent === "lose false");
    await is(() => page.locator("#dialog[open]").count(), 1);
    await is(() => focused(page), "inner-ask");
  },

  async "messages stay while someone reads them"({ page, open }) {
    await open("/actions");
    const message = page.locator(".jsy-toast-region--viewport").locator(".jsy-notice__title");
    await point(message, () => page.locator("#tell").click());
    await page.waitForTimeout(1900);
    await is(() => message.count(), 1, "The message left under the pointer");
    await page.mouse.move(5, 5);
    await message.waitFor({ state: "detached", timeout: 3000 });
    await point(message, () => page.locator("#tell").click());
    await button(page, "Undo").click();
    await until(page, () => document.querySelector("#said").textContent === "undone");
    await is(() => message.count(), 0);
    await page.locator("#replace").click();
    await page.locator("#replace").click();
    await is(() => message.allTextContents(), ["Kept 1"]);
    await page.locator("#error").click();
    await page.getByRole("alert").filter({ hasText: "Not sent" }).waitFor();
  },
  async "messages move into an open dialog and back"({ page, open }) {
    await open("/actions");
    await page.locator("#open").click();
    await page.locator("#inner-tell").click();
    await page.locator("#dialog .jsy-notice__title").waitFor();
    const top = await page.evaluate(() => {
      const box = document.querySelector("#dialog .jsy-notice").getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return !!hit?.closest(".jsy-notice");
    });
    assert.equal(top, true, "The message cannot be reached");
    await page.keyboard.press("Escape");
    await until(
      page,
      () => document.querySelector("jsy-messages")?.parentElement === document.body,
    );
  },

  async "a message from before stays in reach when a dialog opens"({ page, open }) {
    await open("/actions");
    await page.locator("#error").click();
    const message = page.locator(".jsy-notice", { hasText: "Not sent" });
    await message.waitFor();
    // Opened by the library, and opened by an application without it.
    for (const show of [
      () => page.locator("#open").click(),
      () => page.evaluate(() => document.querySelector("#own-dialog").showModal()),
    ]) {
      await page.evaluate(() => {
        if (document.querySelector("#own-dialog")) return;
        const own = Object.assign(document.createElement("dialog"), { id: "own-dialog" });
        own.append("Made by hand");
        document.querySelector("main, body").prepend(own);
      });
      await show();
      await until(page, () => {
        const box = document.querySelector("jsy-messages .jsy-notice").getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return !!hit?.closest("dialog:modal .jsy-notice");
      });
    }
    await until(page, () => !!document.querySelector("#own-dialog jsy-messages"));
    await message.getByRole("button", { name: /^Close/ }).click();
    await message.waitFor({ state: "detached" });
  },
  async "a message that moved under the pointer leaves in its time"({ page, open }) {
    await open("/actions");
    const message = page.locator(".jsy-notice", { hasText: "Report deleted" });
    for (const elsewhere of [true, false]) {
      // In a dialog it can stand elsewhere. The browser then never says that the pointer left it.
      const place = `#dialog .jsy-toast-region { translate: 0 ${elsewhere ? -12 : 0}rem; }`;
      await page.addStyleTag({ content: place });
      await point(message, () => page.locator("#tell").click());
      await page.evaluate(() => document.querySelector("#open").click());
      await page.locator("#dialog .jsy-notice").waitFor();
      // Under the pointer again, it waits until the pointer goes away.
      if (!elsewhere) await page.mouse.move(5, 5);
      await message.waitFor({ state: "detached", timeout: 4000 });
      await page.keyboard.press("Escape");
      await page.locator("#dialog").waitFor({ state: "hidden" });
    }
  },
  async "a long dialog begins in its first field, or on its text"({ page, open }) {
    await open("/actions");
    await page.locator("#open-long").click();
    await until(page, () => document.activeElement?.id === "long-name");
    await page.keyboard.type("Fulmar");
    await is(() => page.locator("#long-name").inputValue(), "Fulmar");
    await page.keyboard.press("Escape");
    await is(() => focused(page), "open-long");
    // The only control lies below a text that comes first. Nothing jumps over it.
    await page.locator("#open-terms").click();
    await page.locator("#long:modal").waitFor();
    const top = () =>
      page.evaluate(() => document.querySelector("#long .jsy-dialog__body").scrollTop);
    // Safari moves to its control a moment after the dialog has opened.
    await page.waitForTimeout(500);
    assert.equal(await top(), 0);
    assert.notEqual(await focused(page), "long-last");
    await page.keyboard.press("Escape");
    await is(() => focused(page), "open-terms");
    // A field that is higher than the window is still the place to write.
    await page.locator("#open-note").click();
    await is(() => focused(page), "long-note");
    await page.keyboard.type("Fog");
    await is(() => page.locator("#long-note").inputValue(), "Fog");
    await is(async () => (await top()) < 60, true);
    await page.keyboard.press("Escape");
  },
  async "a dialog gives the field below it back with the cursor where it was"({ page, open }) {
    await open("/actions");
    const note = page.getByRole("textbox", { name: "Note", exact: true });
    const chosen = () =>
      note.evaluate((it) => [it.matches(":focus"), it.selectionStart, it.selectionEnd]);
    await note.evaluate((it) => {
      it.focus();
      it.setSelectionRange(5, 9);
    });
    // Opened by a key or by the page itself, so the focus is still in the field.
    await page.locator("#open").evaluate((it) => it.click());
    await page.locator("#dialog:modal").waitFor();
    await page.keyboard.press("Escape");
    await page.locator("#dialog").waitFor({ state: "hidden" });
    await is(chosen, [true, 5, 9]);
    // Chromium loses it when the page closes the dialog while a field in there has the focus.
    await page.locator("#open-long").evaluate((it) => it.click());
    await is(() => focused(page), "long-name");
    await page
      .locator("#long")
      .getByRole("button", { name: "Not now" })
      .evaluate((it) => it.click());
    await page.locator("#long").waitFor({ state: "hidden" });
    await is(chosen, [true, 5, 9]);
  },
  async "an open list shows the options that come later"({ page, open }) {
    await open("/actions");
    const pier = page.getByRole("combobox", { name: "Pier" });
    await pier.click();
    await page.keyboard.press("ArrowDown");
    await is(() => page.getByRole("option").count(), 2);
    await page.locator("#more-piers").evaluate((it) => it.click());
    await is(
      () => page.getByRole("option").allInnerTexts(),
      ["North pier", "South pier", "East pier", "West pier"],
    );
    await page.keyboard.press("End");
    await page.keyboard.press("Escape");
  },
  async "a long address never breaks inside its port"({ page, open }) {
    await open("/actions");
    const broken = await page.evaluate(async () => {
      const copy = document.querySelector("#service");
      const code = copy.querySelector("code");
      const words = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
      const port = [];
      while (words.nextNode()) {
        const at = words.currentNode.data.indexOf(":21114");
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(words.currentNode, at);
        range.setEnd(words.currentNode, at + 6);
        port.push(range);
      }
      const torn = [];
      const heights = new Set();
      for (let width = 700; width >= 160; width -= 7) {
        copy.style.inlineSize = `${width}px`;
        heights.add(code.getBoundingClientRect().height);
        const lines = new Set(Array.from(port[0].getClientRects(), (box) => Math.round(box.top)));
        if (lines.size !== 1) torn.push(width);
      }
      getSelection().selectAllChildren(code);
      return { torn, ports: port.length, heights: heights.size, text: `${getSelection()}` };
    });
    assert.deepEqual(broken.torn, []);
    assert.equal(broken.ports, 1);
    assert.ok(broken.heights > 2, "The address was never longer than a line");
    assert.equal(broken.text, "http://nanopi.harbour.example:21114/service/tides?tab=2");
  },

  async "dialog ignores a cancelled file picker"({ page, open }) {
    await open("/actions");
    await page.locator("#open").click();
    await page.evaluate(() =>
      document.querySelector("#file").dispatchEvent(new Event("cancel", { bubbles: true })),
    );
    await page.waitForTimeout(100);
    await is(() => page.locator("#dialog[open]").count(), 1);
    await is(() => page.getByRole("dialog", { name: "Rename" }).count(), 1);
    await page.mouse.click(5, 5);
    await until(page, () => !document.querySelector("#dialog[open]"));
  },
  async "dialog of a strict host survives Escape twice"({ page, open }) {
    await open("/actions");
    await page.locator("#open-strict").click();
    await page.locator("#strict:modal").waitFor();
    for (let count = 1; count < 5; count += 1) {
      await page.keyboard.press("Escape");
      await until(page, (n) => document.querySelector("#asks").textContent === String(n), count);
      await is(() => page.locator("#strict:modal").count(), 1, `Closed at Escape ${count}`);
    }
    await page.locator("#strict-close").click();
    await until(page, () => !document.querySelector("#strict[open]"));
    await is(() => focused(page), "open-strict");
  },

  async "a busy button keeps focus and works once"({ page, open }) {
    await open("/actions");
    await page.locator("#busy").focus();
    await page.keyboard.press("Enter");
    await is(() => page.locator("#busy").getAttribute("aria-busy"), "true");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await is(() => focused(page), "busy");
    await is(() => text(page, "#sent"), "1");
    // The page ends the work only now, so a slow computer has no say in this.
    await page.evaluate(() => document.querySelector("#done").click());
    await is(() => page.locator("#busy").getAttribute("aria-busy"), null);
    await page.keyboard.press("Enter");
    await until(page, () => document.querySelector("#sent").textContent === "2");
  },
  "copy without words from the application": copying(async ({ page, open, context }) => {
    await context.grantPermissions(copyRights);
    await open("/actions");
    const copy = page.locator('jsy-copy[value="192.0.2.1"]');
    await copy.getByRole("button", { name: "Copy the address" }).click();
    await is(() => copy.locator("output").textContent(), "Copied");
    await is(() => page.evaluate(() => navigator.clipboard.readText()), "192.0.2.1");
  }),
  async "tabs keep what was typed"({ page, open }) {
    await open("/actions");
    const log = page.getByRole("tab", { name: "Log 3" });
    await log.waitFor();
    await page.locator("#note-log").fill("high water");
    await log.focus();
    await page.keyboard.press("ArrowRight");
    await page.locator("#note-notes").waitFor();
    await is(() => page.getByRole("tab", { name: "Notes" }).getAttribute("aria-selected"), "true");
    await is(() => page.locator("#note-log").isVisible(), false);
    await page.keyboard.press("Home");
    await is(() => page.locator("#note-log").inputValue(), "high water");
  },
  async "menu with a tick, a level and a link"({ page, open }) {
    await open("/actions");
    const opener = page.getByRole("button", { name: "Actions", exact: true });
    await opener.click();
    const tick = page.getByRole("menuitemcheckbox", { name: "Show wind" });
    await tick.waitFor();
    await is(() => tick.getAttribute("aria-checked"), "true");
    // JSY CSS draws the sign before the words, so the control draws none of its own.
    const signs = (item) =>
      item.querySelectorAll("svg").length +
      (getComputedStyle(item, "::before").maskImage.startsWith("url(") ? 1 : 0);
    assert.equal(await tick.evaluate(signs), 1);
    await page.locator('[role="menu"] :focus').waitFor();
    await page.keyboard.press("s");
    await page.keyboard.press("Enter");
    await until(page, () => document.querySelector("#said").textContent === "wind");
    await is(() => focused(page), "Actions");
    await page.keyboard.press("ArrowDown");
    await is(() => tick.getAttribute("aria-checked"), "false");
    await page.locator('[role="menu"] :focus').waitFor();
    await page.keyboard.press("m");
    await page.keyboard.press("ArrowRight");
    await page.getByRole("menuitem", { name: "Print" }).waitFor();
    await page.keyboard.press("ArrowLeft");
    await tick.waitFor();
    await page.evaluate(() => {
      window.stayed = true;
    });
    await page.getByRole("menuitem", { name: "Open the far page" }).click();
    await page.getByRole("heading", { name: "Far" }).waitFor();
    await is(() => page.evaluate(() => window.stayed), true, "The page was loaded again");
  },

  async "an application leads the focus on when a menu closes"({ page, open }) {
    await open("/actions");
    const opener = page.getByRole("button", { name: "Leads on", exact: true });
    const after = () => page.evaluate(() => document.activeElement.id);
    await opener.click();
    await page.getByRole("menuitem", { name: "One" }).click();
    await is(after, "after");
    await opener.click();
    await page.locator('[role="menu"] :focus').waitFor();
    await page.keyboard.press("Escape");
    await is(after, "after");
  },
  async "an application leads the focus on when a list has its answer"({ page, open }) {
    await open("/actions");
    const pier = page.getByRole("combobox", { name: "Pier" });
    const after = () => page.evaluate(() => document.activeElement.id);
    await pier.click();
    await page.getByRole("option", { name: "North pier" }).click();
    await is(after, "after");
    await page.locator("jsy-search-select").getByRole("button", { name: "Clear" }).click();
    await is(after, "after");
    await is(() => pier.inputValue(), "");
  },
  async "quantity while someone types"({ page, open }) {
    await open("/forms");
    const seats = page.getByRole("spinbutton", { name: "Seats" });
    await seats.fill("");
    await is(async () => (await draft(page)).seats, null);
    await seats.pressSequentially("-");
    await page.waitForTimeout(100);
    await seats.pressSequentially("5");
    await is(() => seats.inputValue(), "-5", "The sign was lost");
    await seats.fill("7");
    await is(async () => (await draft(page)).seats, 7);
    const more = page.getByRole("button", { name: "More: Seats" });
    await more.click();
    await is(async () => (await draft(page)).seats, 8);
    await is(() => more.getAttribute("aria-disabled"), "true");
    await more.click({ force: true });
    await is(async () => (await draft(page)).seats, 8, "The button passed the largest value");
    await seats.fill("20");
    await seats.blur();
    await page.getByText("Use 8 or less.").waitFor();
    await is(() => seats.getAttribute("aria-invalid"), "true");
    await page.locator("#fill").click();
    await until(page, () => document.querySelector('[type="number"]').value === "3");
  },
  async "date and time in parts"({ page, open }) {
    await open("/forms");
    const day = page.getByLabel("Date");
    const clock = page.getByLabel("Time", { exact: true });
    await day.fill("2027-03-01");
    await is(async () => (await draft(page)).start, null);
    await is(() => day.inputValue(), "2027-03-01", "The date was cleared before the time came");
    await clock.fill("09:30");
    await is(async () => (await draft(page)).start, "2027-03-01T09:30");
    await page.getByText("Europe/Helsinki").waitFor();
    await clock.fill("");
    await is(async () => (await draft(page)).start, null);
    await is(() => day.inputValue(), "2027-03-01");
    await page.locator("#submit").focus();
    await page.getByText("Fill in both the date and the time.").waitFor();
    await page.locator("#fill").click();
    await until(page, () => document.querySelector('[type="time"]').value === "09:30");
    await is(() => page.getByText("Fill in both").count(), 0);
  },
  async "choose from a list by typing"({ page, open }) {
    await open("/forms");
    const language = page.getByRole("combobox", { name: "Language" });
    await language.click();
    await language.pressSequentially("ru");
    await page.getByRole("option", { name: "Russian" }).waitFor();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await is(async () => (await draft(page)).language, "ru");
    await is(() => language.inputValue(), "Russian");
    await language.fill("something else");
    await page.locator("#submit").focus();
    await is(() => language.inputValue(), "Russian", "A half entry stayed in the field");
    await page.getByRole("button", { name: "Clear", exact: true }).first().click();
    await is(async () => (await draft(page)).language, null);
    await language.fill("ro");
    await page.keyboard.press("Escape");
    await is(() => language.getAttribute("aria-expanded"), "false");
    await page.locator("#fill").click();
    await until(page, () => document.querySelector('[role="combobox"]').value === "Portuguese");
  },
  async "search on a server"({ page, open }) {
    await open("/forms");
    const place = page.getByRole("combobox", { name: "Place" });
    await place.click();
    await place.pressSequentially("b");
    await page.waitForTimeout(400);
    await place.pressSequentially("ri");
    await page.getByRole("option", { name: "Bristol" }).waitFor();
    await page.waitForTimeout(900);
    await is(
      () => page.getByRole("listbox").getByRole("option").count(),
      1,
      "An older answer replaced the newer one",
    );
    await page.getByRole("option", { name: "Bristol" }).click();
    await is(() => text(page, "#place"), "brist");
    await is(() => place.inputValue(), "Bristol");
    await place.fill("x");
    await page.locator(".jsy-combobox__status").getByText("The search did not work").waitFor();
    await place.fill("malm");
    await page.getByRole("option", { name: "Malmö" }).waitFor();
    await place.fill("zzz");
    await page.locator(".jsy-combobox__status").getByText("No match").waitFor();
  },
  async "files, their limits and removal"({ page, open }) {
    await open("/forms");
    const file = (name, size) => ({ name, mimeType: "text/plain", buffer: Buffer.alloc(size) });
    const picker = page.locator('jsy-file-chooser[label="Papers"] input[type="file"]');
    await picker.setInputFiles([file("a.txt", 10), file("b.txt", 2000)]);
    await is(() => text(page, "#papers"), "2");
    await page
      .getByText(/Larger than/)
      .first()
      .waitFor();
    await picker.setInputFiles([file("c.png", 10)]);
    await page.getByText("This type does not fit").first().waitFor();
    const before = Number(await text(page, "#papers"));
    await page
      .getByRole("button", { name: /^Remove/ })
      .first()
      .click();
    await until(
      page,
      (n) => document.querySelector("#papers").textContent === String(n),
      before - 1,
    );
    await isNot(() => focused(page), "", "Focus was lost with the removed file");
    await isNot(() => page.evaluate(() => document.activeElement.tagName), "BODY");
  },
  async "errors appear after leaving and lead to their field"({ page, open }) {
    await open("/forms");
    const name = page.getByRole("textbox", { name: "Name" });
    await is(() => name.getAttribute("aria-invalid"), null);
    await name.focus();
    await name.blur();
    await page.getByText("Fill in this field.").first().waitFor();
    await is(() => name.getAttribute("aria-invalid"), "true");
    await page.locator("#submit").click();
    const problems = page.getByRole("group", { name: "2 entries need a change" });
    await problems.waitFor();
    await problems.getByRole("button").first().click();
    await is(() => focused(page), "name");
    await problems.getByRole("button").last().click();
    await is(() => page.evaluate(() => document.activeElement.type), "date");
    await name.fill("Ana Maria Pop");
    await is(() => page.locator("jsy-field small").first().textContent(), "13 of 12");
    await name.fill("Ana");
    await is(
      () => page.getByRole("textbox", { name: "Name", description: /As on the door/ }).count(),
      1,
    );
    await page.locator("#reset").click();
    await page.getByRole("radio", { name: "Talk" }).check();
    await is(async () => (await draft(page)).kind, "talk");
  },
  async "saving, failing and a conflict"({ page, open }) {
    await open("/forms");
    await page.locator("#fill").click();
    await page.getByText("Not saved yet").waitFor();
    await page.locator("#answer").selectOption("no");
    await page.locator("#submit").click();
    await page
      .getByText("The server is full.")
      .or(page.getByText("Your changes are still here"))
      .first()
      .waitFor();
    await page.locator("#answer").selectOption("yes");
    await button(page, "Try again").click();
    await until(page, () => document.querySelector("#stored").textContent.includes("Ana"));
    // The time beside it changes every minute. A screen reader must not say that each time.
    const status = page.locator("jsy-save-status");
    await is(() => status.getByRole("status").textContent(), "Saved");
    await is(() => status.innerText(), "Saved now");
    await page.locator("#answer").selectOption("conflict");
    await page.locator("#name").fill("Bo");
    await page.locator("#submit").click();
    await page.getByText("Someone else changed this record.").waitFor();
    await button(page, "Keep my version").click();
    await until(page, () => document.querySelector("#stored").textContent.includes("Bo"));
    await page.locator("#name").fill("Cy");
    await page.locator("#submit").click();
    await button(page, "Use the other version").click();
    await is(() => page.locator("#name").inputValue(), "Other");
  },
  async "unsaved changes ask and come back"({ page, open }) {
    await open("/forms");
    await page.locator("#name").fill("Draft");
    await page.getByRole("link", { name: "Data" }).click();
    const question = page.getByRole("alertdialog", { name: "Leave without saving?" });
    await question.waitFor();
    await button(question, "Stay here").click();
    assert.equal(new URL(page.url()).pathname, "/forms");
    await page.waitForTimeout(400);
    page.on("dialog", (dialog) => dialog.accept());
    await open("/forms");
    await until(page, () => document.querySelector("#name").value === "Draft");
    await button(page, "Discard changes").click();
    await is(() => page.locator("#name").inputValue(), "");
    await page.getByRole("link", { name: "Data" }).click();
    await page.getByRole("heading", { name: "Data" }).waitFor();
  },
  async "the other two kinds of forms"({ page, open }) {
    await open("/forms");
    const copies = page.getByRole("spinbutton", { name: "Copies" });
    await page.locator("#copies-four").click();
    await is(() => copies.inputValue(), "4");
    await copies.fill("6");
    await copies.blur();
    await until(page, () => document.querySelector("#copies").textContent === "6 true");
    await page.locator("#copies-off").click();
    await is(() => copies.isDisabled(), true);
    await page.getByRole("spinbutton", { name: "Plain" }).fill("9");
    await until(page, () => document.querySelector("#plain").textContent === "9");
  },

  async "every state of data"({ page, open }) {
    await open("/data");
    const state = page.locator("#state");
    await page.locator("#inside").focus();
    await state.evaluate((select) => {
      select.value = "failed";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.locator('.jsy-state[data-jsy-state="failed"] h3').waitFor();
    await isNot(() => page.evaluate(() => document.activeElement.tagName), "BODY");
    await page.locator('[data-jsy-for="failed"] button').first().click();
    await isNot(() => text(page, "#asked"), "");
    for (const name of ["refreshing", "stale", "ready"]) {
      await state.selectOption(name);
      await page.locator("#content").waitFor();
    }
    for (const name of ["empty", "no-match", "offline", "no-access"]) {
      await state.selectOption(name);
      await page.locator(`[data-jsy-for="${name}"] h3`).waitFor();
      await is(() => page.locator("#content").count(), 0);
    }
    await state.selectOption("loading");
    await page.locator(".jsy-skeleton--rows").waitFor();
  },
  async "pages and order of a table"({ page, open }) {
    await open("/data");
    const table = page.locator("jsy-result-window");
    await table.getByText("1 to 25 of 312").waitFor();
    await button(table, "Next").click();
    await table.getByText("26 to 50 of 312").waitFor();
    await is(() => focused(page), "Next");
    await table.getByRole("combobox").selectOption("50");
    await table
      .getByText(/of 312/)
      .first()
      .waitFor();
    await table.getByRole("button", { name: /^Name/ }).click();
    await is(() => text(page, "#sort"), "name ascending");
    await is(
      () => table.getByRole("columnheader", { name: /Name/ }).getAttribute("aria-sort"),
      "ascending",
    );
    await table.getByRole("button", { name: /^Name/ }).click();
    await is(() => text(page, "#sort"), "name descending");
    const links = page.locator("#links");
    await links.getByRole("link", { name: "Next" }).click();
    await is(() => text(page, "#linked"), "3");
    await is(async () => new URL(page.url()).search, "?page=3", "The address names another page");
    await links.getByRole("link", { name: "Next" }).click();
    await is(() => links.getByRole("link", { name: "Next" }).count(), 0);
    await is(() => page.evaluate(() => document.activeElement.textContent), "4");
    await is(
      () => links.getByRole("link", { name: "Previous" }).getAttribute("href"),
      "/data?page=3",
    );
  },
  async "tick many with the keyboard"({ page, open }) {
    await open("/data");
    const grid = page.getByRole("grid", { name: "Files" });
    const mark = (id) => grid.getByRole("checkbox", { name: `File ${id}` });
    await is(() => grid.locator('[tabindex="0"]').count(), 1);
    await mark("a").focus();
    await page.keyboard.press("Space");
    await page.getByText("1 selected", { exact: true }).waitFor();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await mark("d").click({ modifiers: ["Shift"] });
    await page.getByText("3 selected", { exact: true }).waitFor();
    await is(() => mark("b").isChecked(), true);
    await is(() => mark("c").isChecked(), false, "A file in use was ticked");
    await page.locator("#shorter").click();
    await page.getByText("3 selected, 1 not shown").waitFor();
    await button(page, "Clear those not shown").click();
    await page.getByText("2 selected", { exact: true }).waitFor();
    await mark("a").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await is(() => text(page, "#active"), "a");
  },
  async "side panel beside a list and alone"({ page, open }) {
    await open("/data");
    await page.locator("#basin-North").click();
    const title = page.locator(".jsy-side-panel__title");
    await title.waitFor();
    await is(() => page.evaluate(() => document.activeElement.textContent.trim()), "North");
    await page.locator("#basin-South").click();
    await until(
      page,
      () => document.querySelector(".jsy-side-panel__title").textContent === "South",
    );
    await page.keyboard.press("Escape");
    await title.waitFor({ state: "hidden" });
    await is(() => focused(page), "basin-South");
    await page.setViewportSize({ width: 390, height: 800 });
    await page.locator("#basin-North").click();
    await button(page, "Back to the list").click();
    await page.locator("#basin-North").waitFor();
    await is(() => focused(page), "basin-North");
  },
  async "small lines, people and pictures"({ page, open }) {
    await open("/data");
    const line = page.getByRole("img", { name: "Load in the last hour" });
    const box = await line.boundingBox();
    assert.ok(box.width > 40 && box.height > 20, JSON.stringify(box));
    await is(() => page.locator("jsy-sparkline").nth(1).locator("circle").count(), 1);
    await is(() => page.locator("jsy-sparkline").nth(2).locator("path, circle").count(), 0);
    await page.locator("jsy-person").getByText("NB").waitFor();
    await page.getByRole("list", { name: "On this round" }).getByText("+2").waitFor();
    // Pictures load when they come near the window.
    await page.locator("#good").scrollIntoViewIfNeeded();
    await page.locator('#good [data-jsy-state="ready"]').waitFor();
    await page.locator('#bad [data-jsy-state="failed"]').waitFor();
    const shape = await page.locator("#good jsy-picture").boundingBox();
    assert.ok(Math.abs(shape.width / shape.height - 4 / 3) < 0.05, JSON.stringify(shape));
  },

  async "moving between pages"({ page, open }) {
    await open("/");
    await is(() => page.title(), "Home · Parts");
    await page.locator("#far").scrollIntoViewIfNeeded();
    const height = await page.evaluate(() => scrollY);
    // The bar stands there for half a second, so a busy computer could look too late.
    await page.evaluate(() => {
      new MutationObserver((_, all) => {
        const bar = document.querySelector("jsy-route-progress progress");
        if (!bar?.checkVisibility() || !bar.getBoundingClientRect().height) return;
        document.body.dataset.bar = bar.getAttribute("aria-label");
        all.disconnect();
      }).observe(document.body, { subtree: true, childList: true });
    });
    await page.locator("#far").click();
    await is(() => page.evaluate(() => document.body.dataset.bar), "Loading the page");
    await page.getByRole("heading", { name: "Far" }).waitFor();
    await until(page, () => document.activeElement?.tagName === "H1");
    await is(() => page.title(), "Far · Parts");
    await page.locator("jsy-route-progress").getByText(/Far/).waitFor({ state: "attached" });
    await is(
      () => page.locator('link[rel="canonical"]').getAttribute("href"),
      "https://example.org/far",
    );
    await is(() => page.locator('meta[name="description"]').count(), 0);
    await is(() => page.locator('script[type="application/ld+json"]').count(), 0);
    await is(() => page.evaluate(() => scrollY), 0);
    await page.goBack();
    await until(page, () => document.activeElement?.id === "far");
    await until(page, (place) => Math.abs(scrollY - place) < 200, height);
    await is(() => page.locator('meta[name="description"]').count(), 1);
  },
  async "display settings in every tab"({ page, open, context }) {
    await open("/actions");
    const other = await context.newPage();
    await other.goto(`${origin}/data`);
    await other.locator('body[data-jsy-theme="rust"]').waitFor();
    await page.locator("#teal").click();
    await other.locator('body[data-jsy-theme="teal"][data-jsy-density="compact"]').waitFor();
    await page.reload();
    await page.locator('body[data-jsy-theme="teal"]').waitFor();
    await page.locator("#reset-display").click();
    await other.locator('body[data-jsy-theme="rust"][data-jsy-density="regular"]').waitFor();
  },
  async "a lost connection"({ page, open, context }) {
    await open("/data");
    await context.setOffline(true);
    await page.getByText("No connection").first().waitFor();
    await context.setOffline(false);
    await page.locator(".jsy-notice--success", { hasText: "Connected again." }).waitFor();
  },
};

// Each group of parts keeps its own checks beside the pages that they use. Checks of speed run alone.
const alone = new Set();
for (const group of Object.values(await groups("parts/checks")))
  for (const [name, check] of Object.entries({ ...group.checks, ...group.speed })) {
    assert.ok(!checks[name], `Two checks are called "${name}"`);
    checks[name] = check;
    if (group.speed?.[name]) alone.add(name);
  }

const cases = Object.entries(checks).map(([name, check]) => ({
  name,
  alone: alone.has(name),
  context: {
    ...(/press|finger/.test(name) ? { hasTouch: true } : {}),
    ...(name.includes("on a phone") ? phone : {}),
  },
  run: ({ page, context }) =>
    check({
      page,
      context,
      origin,
      async open(path) {
        // The first pages of a cold machine take long.
        await page.goto(origin + path, { timeout: 20_000 });
        await page.locator("html[data-ready]").waitFor({ timeout: 20_000 });
      },
    }),
}));

await runCases(cases, {
  out: resolve(process.env.PARTS_OUT ?? "dist/parts/failures"),
  warm: `${origin}/actions`,
  // Marks the heading that the server sent. A page that is built again loses the mark.
  prepare: ({ context }) =>
    context.addInitScript(() => {
      const seen = new MutationObserver(() => {
        const heading = document.querySelector("main h1");
        if (!heading) return;
        heading.fromServer = true;
        seen.disconnect();
      });
      seen.observe(document, { childList: true, subtree: true });
    }),
});
close();
