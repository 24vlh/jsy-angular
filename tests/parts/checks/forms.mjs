import assert from "node:assert/strict";
import { pageFaults } from "../../page-check.mjs";
import { drawn, is } from "../../runner.mjs";
import { tooMuch, work } from "../../work.mjs";

const text = (page, selector) => page.locator(selector).textContent();
const shows = (page, selector, wanted) =>
  page.waitForFunction(
    ([query, value]) => document.querySelector(query).textContent.trim() === value,
    [selector, wanted],
  );
const active = (page) =>
  page.evaluate(
    () => document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent,
  );
const inView = (locator, frame) =>
  locator.evaluate((node, query) => {
    const row = node.getBoundingClientRect();
    const box = node.closest(query).getBoundingClientRect();
    return row.top >= box.top - 1 && row.bottom <= box.bottom + 1;
  }, frame);

export const speed = {
  async "an arrow key in a long list concerns two of its options"({ page, open }) {
    await open("/forms");
    await page.getByRole("combobox", { name: "Parcel" }).focus();
    const press = () => work(page, () => page.keyboard.press("ArrowDown"));
    await press();
    const option = (name) => page.getByRole("option", { name, exact: true });
    await option("Parcel 2500").waitFor();
    // The key that brings a hundred more options is not one of these.
    for (const number of [2501, 2502, 2503]) {
      const done = await press();
      console.log("   an arrow key among 5,000 options:", JSON.stringify(done));
      assert.deepEqual(tooMuch(done, { changed: 10, read: 10, styled: 60 }), []);
      await is(() => option(`Parcel ${number}`).getAttribute("data-jsy-active"), "");
      await is(() => page.locator("[role=option][data-jsy-active]").count(), 1);
    }
  },
};

export const checks = {
  async "what was chosen stands below its field and not at its edge"({ page, open }) {
    await open("/forms");
    const tail = (name) =>
      page.locator(name).evaluate((node) => {
        const box = (part) => part.getBoundingClientRect();
        const row = node.querySelector(":scope > .jsy-cluster");
        const field = box(node.querySelector("jsy-field")).bottom;
        return {
          row: row ? Math.round(box(row).top - field) : null,
          all: Math.round(box(node).bottom - field),
        };
      });
    const several = "jsy-multi-select";
    await is(async () => (await tail(several)).row > 4, true);
    assert.deepEqual((await pageFaults(page)).touching, []);
    // Without a choice nothing stands there, and nothing takes room.
    const parcel = 'jsy-search-select:has(> jsy-field label:text-is("Parcel"))';
    const clear = page.locator(parcel).getByRole("button", { name: "Clear" });
    if (await clear.count()) await clear.click();
    await is(async () => (await tail(parcel)).all, 0);
    await page.locator(parcel).getByRole("combobox").click();
    await page.locator(parcel).getByRole("option").first().click();
    await is(async () => (await tail(parcel)).row > 4, true);
    assert.deepEqual((await pageFaults(page)).touching, []);
  },
  async "a reset empties a day and a time that nobody finished"({ page, open }) {
    await open("/forms");
    const start = page.locator("jsy-date-time");
    const fields = [start.locator('input[type="date"]'), start.locator('input[type="time"]')];
    const unfinished = (field) => field.evaluate((it) => it.validity.badInput);
    for (const field of fields) {
      await field.press("1");
      await field.blur();
      await is(() => unfinished(field), true);
    }
    await page.locator("#reset").click();
    // Safari keeps the digits when an empty value is written over them.
    for (const field of fields) await is(() => unfinished(field), false);
    await is(() => start.getByRole("alert").count(), 0);
  },

  async "closing the page asks while a form has changes"({ page, open }) {
    await open("/forms");
    const holds = () =>
      page.evaluate(() => !dispatchEvent(new Event("beforeunload", { cancelable: true })));
    await is(holds, false);
    await page.getByRole("spinbutton", { name: "Seats" }).fill("7");
    await is(holds, true);
  },
  async "a press on Save counts while the field above it gets its message"({ page, open }) {
    await open("/forms");
    const name = page.getByRole("textbox", { name: "Name" });
    const save = page.locator("#submit");
    const message = page.locator("jsy-field", { has: name }).getByText("Fill in this field.");
    const place = async () => Math.round((await save.boundingBox()).y);
    await save.scrollIntoViewIfNeeded();
    await name.evaluate((field) => field.focus({ preventScroll: true }));
    const before = await place();
    const box = await save.boundingBox();
    // Near the upper edge, where the smallest move would lose the press.
    await page.mouse.move(box.x + box.width / 2, box.y + 5);
    await page.mouse.down();
    await is(() => name.evaluate((field) => field === document.activeElement), false);
    // As long as a person holds a button. Nothing may move in this time.
    await page.waitForTimeout(150);
    assert.equal(await place(), before, "The button moved away under the pointer");
    await page.mouse.up();
    await message.waitFor();
    await page.getByRole("group", { name: /need/ }).waitFor();
    // A press that ends somewhere else does nothing, and the message still comes.
    await page.reload();
    await page.locator("html[data-ready]").waitFor();
    await name.focus();
    const again = await save.boundingBox();
    await page.mouse.move(again.x + 5, again.y + 5);
    await page.mouse.down();
    await page.mouse.move(again.x + 5, again.y - 40);
    await page.mouse.up();
    await message.waitFor();
    assert.equal(await page.getByRole("group", { name: /need/ }).count(), 0);
  },
  async "the keyboard shows the message of a field at once"({ page, open }) {
    await open("/forms");
    const name = page.getByRole("textbox", { name: "Name" });
    await name.focus();
    await page.keyboard.press("Tab");
    await page.locator("jsy-field", { has: name }).getByText("Fill in this field.").waitFor();
  },
  async "words typed after a click replace the choice in the field"({ page, open }) {
    await open("/forms");
    const parcel = page.getByRole("combobox", { name: "Parcel" });
    const found = page.getByRole("option", { name: "Parcel 77", exact: true });
    for (const first of ["nothing", "the keyboard"]) {
      if (first === "the keyboard") await parcel.focus();
      await parcel.click();
      // The browser sets its cursor when the click is over, and people type later than that.
      await page.evaluate(() => new Promise((done) => setTimeout(done, 50)));
      await page.keyboard.type("Parcel 77");
      await is(async () => parcel.inputValue(), "Parcel 77", `After ${first}`);
      await found.waitFor();
      await page.keyboard.press("Escape");
      await page.locator("body").click({ position: { x: 2, y: 2 } });
      await is(async () => parcel.inputValue(), "Parcel 2500");
    }
  },
  async "a list of 5,000 options opens at the present choice and stays small"({ page, open }) {
    await open("/forms");
    const parcel = page.getByRole("combobox", { name: "Parcel" });
    const list = page.getByRole("listbox", { name: "Parcel" });
    await is(async () => parcel.inputValue(), "Parcel 2500");
    await parcel.focus();
    await page.keyboard.press("ArrowDown");
    const chosen = list.getByRole("option", { name: "Parcel 2500", exact: true });
    await chosen.waitFor();
    await is(async () => chosen.getAttribute("aria-selected"), "true");
    await is(async () => chosen.getAttribute("aria-posinset"), "2500");
    await is(async () => chosen.getAttribute("aria-setsize"), "5000");
    await is(async () => inView(chosen, ".jsy-combobox__list"), true, "The choice is out of view");
    assert.ok((await list.getByRole("option").count()) <= 100, "The whole list was drawn");
    // From the first option the arrow leads to the last one.
    await parcel.fill("");
    await page.keyboard.press("ArrowUp");
    const last = list.getByRole("option", { name: "Parcel 5000", exact: true });
    await last.waitFor();
    await is(
      async () => inView(last, ".jsy-combobox__list"),
      true,
      "The last option is out of view",
    );
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await shows(page, "#parcel", "p1");
    await is(async () => parcel.inputValue(), "Parcel 1");
  },
  async "a long list grows while someone scrolls, in both directions"({ page, open }) {
    await open("/forms");
    await page.getByRole("combobox", { name: "Parcel" }).click();
    const popup = page.locator(".jsy-combobox__list:visible");
    const first = () =>
      popup.evaluate((node) => {
        const top = node.getBoundingClientRect().top;
        const rows = [...node.querySelectorAll('[role="option"]')];
        return rows.find((row) => row.getBoundingClientRect().bottom > top + 1).textContent.trim();
      });
    const count = () => popup.getByRole("option").count();
    const before = await count();
    await popup.evaluate((node) => node.scrollTo(0, node.scrollHeight));
    await is(async () => (await count()) > before, true);
    await drawn(page);
    const below = await count();
    await popup.evaluate((node) => node.scrollTo(0, 40));
    const seen = await first();
    await is(async () => (await count()) > below, true);
    await page.waitForTimeout(100);
    await is(async () => first(), seen, "The rows jumped when more arrived above them");
  },
  async "an open list follows the list of the application"({ page, open }) {
    await open("/forms");
    const quay = page.getByRole("combobox", { name: "Quay" });
    const popup = page.locator("jsy-search-select[label=Quay] .jsy-combobox__list");
    const rows = async () =>
      (await popup.getByRole("option").allTextContents()).map((it) => it.trim());
    const marked = async () =>
      (await popup.locator("[data-jsy-active]").allTextContents()).map((it) => it.trim());
    const said = () => page.locator("jsy-search-select[label=Quay] [role=status]").textContent();
    // The list changes by itself, so the focus stays in the field.
    const change = (id) => page.locator(id).evaluate((button) => button.click());

    // Somebody types before the list is there.
    await quay.fill("quay 29");
    await is(() => popup.locator(".jsy-combobox__status").innerText(), "No match");
    await change("#quays-arrive");
    await is(async () => (await rows()).slice(0, 2), ["Quay 29", "Quay 129"]);
    await is(said, "13 results");
    await is(() => popup.locator(".jsy-combobox__status").count(), 0);
    await page.keyboard.press("Escape");

    // Opened before it is there, the list still begins at the present choice.
    await change("#quays-go");
    await quay.click();
    await is(said, "No match");
    await change("#quays-arrive");
    await is(marked, ["Quay 2"]);
    await is(async () => (await rows()).length, 100);

    // The mark belongs to its option and not to its place.
    await page.keyboard.press("ArrowDown");
    await is(marked, ["Quay 3"]);
    await change("#quays-more");
    await is(
      async () => (await rows()).slice(0, 5),
      ["Quay Alma", "Quay Boreas", "Quay 1", "Quay 2", "Quay 3"],
    );
    await is(marked, ["Quay 3"]);
    await page.keyboard.press("Enter");
    await shows(page, "#quay", "quay-3");

    // Whoever reads further down stays there, and a list that got short is shown whole.
    await quay.fill("quay");
    await is(marked, []);
    // An answer begins at the top. Nobody scrolls in it before it is there.
    await drawn(page);
    await popup.evaluate((node) => node.scrollTo(0, 600));
    await change("#quays-arrive");
    await is(async () => (await rows())[0], "Quay 1");
    assert.ok((await popup.evaluate((node) => node.scrollTop)) > 400);
    await change("#quays-few");
    await is(rows, ["Quay 1", "Quay 2", "Quay 3"]);
    await change("#quays-go");
    await is(said, "No match");
    await is(() => quay.inputValue(), "quay");
  },
  async "choose several with the keyboard and take them away again"({ page, open }) {
    await open("/forms");
    const field = page.getByRole("combobox", { name: "Harbours" });
    const list = page.getByRole("listbox", { name: "Harbours" });
    await field.focus();
    await page.keyboard.press("ArrowDown");
    await list.getByRole("group", { name: "North" }).waitFor();
    assert.equal(
      await list.getByRole("option", { name: "Oslo" }).getAttribute("aria-selected"),
      "true",
    );
    await page.keyboard.press("Enter");
    await shows(page, "#harbours", "oslo bergen");
    await is(async () => field.getAttribute("aria-expanded"), "true", "The list closed too early");
    await page.keyboard.type("gali");
    await list.getByRole("option", { name: /Vigo/ }).waitFor();
    await page.keyboard.press("Enter");
    await shows(page, "#harbours", "oslo bergen vigo");
    // Three fit. The fourth one is refused and says why.
    await field.fill("brest");
    await list.getByRole("option", { name: "Brest" }).waitFor();
    assert.equal(
      await list.getByRole("option", { name: "Brest" }).getAttribute("aria-disabled"),
      "true",
    );
    await page.locator(".jsy-combobox__status").getByText("You can choose 3.").waitFor();
    await page.keyboard.press("Enter");
    await is(async () => text(page, "#harbours"), "oslo bergen vigo");
    await page.keyboard.press("Escape");
    await is(async () => field.inputValue(), "");
    const chosen = page.getByRole("group", { name: "Harbours, chosen" });
    await chosen.getByRole("button", { name: "Remove Bergen" }).click();
    await shows(page, "#harbours", "oslo vigo");
    await is(async () => active(page), "Remove Vigo");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await shows(page, "#harbours", "");
    await is(async () => field.evaluate((node) => node === document.activeElement), true);
    await is(async () => chosen.count(), 0);
  },
  async "choose several with the pointer without closing the list"({ page, open }) {
    await open("/forms");
    const field = page.getByRole("combobox", { name: "Harbours" });
    await field.click();
    const list = page.getByRole("listbox", { name: "Harbours" });
    await list.getByRole("option", { name: "Brest" }).click();
    await list.getByRole("option", { name: "Oslo" }).click();
    await shows(page, "#harbours", "brest");
    await is(async () => field.getAttribute("aria-expanded"), "true");
    await page.locator("h1").click();
    await is(async () => list.isVisible(), false);
  },
  async "tabs written in the template"({ page, open }) {
    await open("/actions");
    const tabs = page.getByRole("tablist", { name: "Written tabs" });
    await page.getByText("The first panel").waitFor();
    await tabs.getByRole("tab", { name: "First" }).focus();
    await page.keyboard.press("ArrowRight");
    await page.getByRole("tabpanel", { name: "Second 2" }).getByText("The second panel").waitFor();
    // The third tab is not available, so the arrow goes round to the first one.
    await page.keyboard.press("ArrowRight");
    await page.getByText("The first panel").waitFor();
    await is(async () => tabs.getByRole("tab", { name: "Third" }).isDisabled(), true);
  },
  async "an order changes with buttons, arrows, Home and End"({ page, open }) {
    await open("/data");
    const list = page.getByRole("list", { name: "Stops" });
    await is(async () => list.getByRole("listitem").count(), 40);
    assert.equal(
      await list.getByRole("listitem").nth(1).locator("em").textContent(),
      "stop-2",
      "The row does not show its own content",
    );
    await list.getByRole("button", { name: "Move stop-1 down" }).click();
    await shows(page, "#stops", "stop-2 stop-1 stop-3 stop-4");
    await list.getByRole("button", { name: "Move stop-40 up" }).focus();
    await page.keyboard.press("Home");
    // The third place is fixed. The entries around it move on.
    await shows(page, "#stops", "stop-40 stop-2 stop-3 stop-1");
    assert.match(await active(page), /^Move stop-40 /);
    await page.getByRole("status").getByText("stop-40, 1 of 40").waitFor();
    await page.keyboard.press("ArrowDown");
    await shows(page, "#stops", "stop-2 stop-40 stop-3 stop-1");
    await page.keyboard.press("End");
    await page.getByRole("status").getByText("stop-40, 40 of 40").waitFor();
    assert.match(await active(page), /^Move stop-40 /);
  },
  async "a drag scrolls the page near its edge"({ page, open }) {
    await open("/data");
    const list = page.getByRole("list", { name: "Stops" });
    const handle = list.getByRole("listitem").nth(1).locator(".jsy-reorder__handle");
    await handle.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = await handle.boundingBox();
    const start = await page.evaluate(() => scrollY);
    const x = box.x + box.width / 2;
    await page.mouse.move(x, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, 895, { steps: 5 });
    // Both at one moment, because the page scrolls on past the end of the list.
    await page.waitForFunction(
      (from) => scrollY > from + 300 && document.querySelector(".jsy-reorder__after"),
      start,
    );
    assert.equal(await page.evaluate(() => String(getSelection())), "", "The drag marks text");
    await page.keyboard.press("Escape");
    await is(async () => page.locator(".jsy-reorder__moving").count(), 0);
    const stopped = await page.evaluate(() => scrollY);
    await page.waitForTimeout(200);
    await is(
      async () => page.evaluate(() => scrollY),
      stopped,
      "The page scrolled on after Escape",
    );
    await page.mouse.up();
    await is(async () => text(page, "#stops"), "stop-1 stop-2 stop-3 stop-4");
    // The same drag counts when the handle is released over a row.
    await handle.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
    const from = await handle.boundingBox();
    const target = await list.getByRole("listitem").nth(3).boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2, target.y + target.height / 2, { steps: 5 });
    await page.mouse.up();
    await shows(page, "#stops", "stop-1 stop-4 stop-3 stop-2");
  },
  async "an order waits for Save, and a refused one can be sent again"({ page, open }) {
    await open("/data");
    const part = page.locator("#review");
    const save = part.getByRole("button", { name: "Save the order" });
    await is(async () => save.isDisabled(), true);
    await part.getByRole("button", { name: "Move dusk up" }).click();
    await is(async () => text(page, "#watches"), "dawn noon dusk false");
    await save.click();
    // The host declined. The moves are still there.
    await is(async () => text(page, "#watches"), "dawn noon dusk false");
    await is(async () => save.isEnabled(), true);
    await save.click();
    await shows(page, "#watches", "dawn dusk noon false");
    await is(async () => save.isDisabled(), true);
    await part.getByRole("button", { name: "Move dawn down" }).click();
    await page.keyboard.press("Escape");
    await shows(page, "#watches", "dawn dusk noon true");
    assert.match(await part.getByRole("listitem").first().textContent(), /dawn/);
  },
  async "a click beside the list keeps a later order from taking the focus"({ page, open }) {
    await open("/data");
    const list = page.getByRole("list", { name: "Stops" });
    await list.getByRole("button", { name: "Move stop-1 down" }).focus();
    await page.locator("h1").click();
    await page.waitForTimeout(50);
    await is(async () => page.evaluate(() => document.activeElement.tagName), "BODY");
    await page.locator("#turn").evaluate((node) => node.click());
    await shows(page, "#stops", "stop-40 stop-39 stop-38 stop-37");
    await is(async () => page.evaluate(() => document.activeElement.tagName), "BODY");
  },
  async "a form does not go while a file does not fit"({ page, open }) {
    await open("/forms");
    const files = page.locator('jsy-file-chooser input[type="file"]').first();
    const empty = (name) => ({ name, mimeType: "text/plain", buffer: Buffer.alloc(3) });
    await files.setInputFiles([empty("a.txt"), empty("b.exe")]);
    await page.getByText("This type does not fit").waitFor();
    assert.equal(
      await files.evaluate((node) => node.validity.valid),
      false,
      "A form would be sent with a file that does not fit",
    );
    await page.getByRole("button", { name: "Remove b.exe" }).click();
    await page.waitForFunction(
      () => document.querySelector('jsy-file-chooser input[type="file"]').validity.valid,
    );
  },
  async "a stored file goes when the application agrees, and the focus stays with the person"({
    page,
    open,
  }) {
    await open("/forms");
    const form = page.locator("#contract");
    const names = () => form.locator("bdi").allTextContents();
    const remove = (name) => form.getByRole("button", { name: `Remove ${name}` });
    // The answer comes from elsewhere, so nobody presses this button.
    const agree = () => page.locator("#agree").evaluate((node) => node.click());
    const all = ["Lease.pdf", "Annex.pdf", "Plan.pdf"];
    await is(names, all);
    await remove("Lease.pdf").press("Enter");
    await shows(page, "#asked", "lease");
    // No answer yet: the row is there, and so is the focus.
    assert.deepEqual([await names(), await active(page)], [all, "Remove Lease.pdf"]);
    await agree();
    await is(names, all.slice(1));
    await is(() => active(page), "Remove Annex.pdf");
    // Whoever went on meanwhile stays where they are.
    await remove("Annex.pdf").press("Enter");
    await shows(page, "#asked", "annex");
    await page.locator("#name").focus();
    await agree();
    await is(names, ["Plan.pdf"]);
    await page.evaluate(() => new Promise((done) => setTimeout(done, 200)));
    assert.equal(await page.evaluate(() => document.activeElement.id), "name");
    // The form sends the new files. The stored ones are with the record already.
    const added = { name: "New.txt", mimeType: "text/plain", buffer: Buffer.from("Text") };
    await form.locator('input[type="file"]').setInputFiles([added]);
    await is(names, ["Plan.pdf", "New.txt"]);
    const sent = await form.evaluate((node) =>
      new FormData(node).getAll("contract").map(({ name }) => name),
    );
    assert.deepEqual(sent, ["New.txt"]);
  },
};
