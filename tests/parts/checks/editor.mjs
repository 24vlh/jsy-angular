import assert from "node:assert/strict";
import { browserName, copying, cutOff, is, keptBy } from "../../runner.mjs";
import { countSteps, steps, tooMuch, work } from "../../work.mjs";

const part = (page, id) => page.locator(`jsy-editor#${id}`);
const text = (page, id) => part(page, id).locator("textarea");
const tool = (page, id, name) =>
  part(page, id).getByRole("toolbar").getByRole("button", { name, exact: true });
const footer = (page, id) => part(page, id).locator(".jsy-editor__footer");
const count = (page, id) => part(page, id).locator(".jsy-editor__count").innerText();
const spoken = (page, id) => part(page, id).locator(":scope output").textContent();
const preview = (page, id) => part(page, id).locator(".jsy-editor__preview");
const undo = (page) => page.keyboard.press("ControlOrMeta+z");
const redo = (page) => page.keyboard.press("ControlOrMeta+Shift+z");
/** What is chosen in the text. */
const chosen = (page, id) =>
  text(page, id).evaluate((it) => it.value.slice(it.selectionStart, it.selectionEnd));
/** Choose these words, or put the cursor behind them. */
const choose = (page, id, words, only = true) =>
  text(page, id).evaluate(
    (it, [words, only]) => {
      const from = it.value.indexOf(words);
      if (from < 0) throw new Error(`"${words}" is not in "${it.value}"`);
      it.focus();
      it.setSelectionRange(only ? from : from + words.length, from + words.length);
    },
    [words, only],
  );
/** The name of whatever has the focus. */
const at = (page) =>
  page.evaluate(() => {
    const here = document.activeElement;
    const label = here.labels?.[0]?.firstChild ?? here;
    return here.getAttribute("aria-label") ?? label.textContent.trim();
  });
/** Type a text in one piece, as a person who pastes or dictates. */
async function write(page, id, words) {
  await text(page, id).focus();
  await page.keyboard.insertText(words);
  await is(() => text(page, id).inputValue(), words);
}

const START = "High tide\nLow tide";
/** Every tool with what it makes of the word "tide" in the first line. */
const TOOLS = [
  ["Heading", "## High tide\nLow tide"],
  ["Bold", "High **tide**\nLow tide"],
  ["Italic", "High _tide_\nLow tide"],
  ["List", "- High tide\nLow tide"],
  ["Numbered list", "1. High tide\nLow tide"],
  ["Quote", "> High tide\nLow tide"],
  ["Code", "High `tide`\nLow tide"],
];

export const checks = {
  async "each tool writes its signs, and Undo takes back exactly that"({ page, open }) {
    await open("/editor");
    await write(page, "report", START);
    for (const [name, expected] of TOOLS) {
      await choose(page, "report", "tide");
      await tool(page, "report", name).click();
      await is(() => text(page, "report").inputValue(), expected, name);
      // The application has it too, and the text still has the focus and the same words chosen.
      await is(() => page.locator("#length").innerText(), String(expected.length), name);
      assert.equal(await at(page), "Report", name);
      assert.match(await chosen(page, "report"), /tide/, name);
      await undo(page);
      await is(() => text(page, "report").inputValue(), START, `${name}, taken back`);
      await is(() => page.locator("#length").innerText(), String(START.length), name);
      await redo(page);
      await is(() => text(page, "report").inputValue(), expected, `${name}, done again`);
      await undo(page);
      await is(() => text(page, "report").inputValue(), START);
    }
    // The tools never take what was typed before them.
    await undo(page);
    await is(() => text(page, "report").inputValue(), "");
  },
  async "a tool that is used twice leaves the text as it was"({ page, open }) {
    await open("/editor");
    await write(page, "report", START);
    for (const [name] of TOOLS) {
      await choose(page, "report", "tide");
      await tool(page, "report", name).click();
      await is(async () => (await text(page, "report").inputValue()) === START, false, name);
      await tool(page, "report", name).click();
      await is(() => text(page, "report").inputValue(), START, name);
    }
  },
  async "the keys of the tools work in the text, and the browser keeps its own"({ page, open }) {
    await open("/editor");
    await write(page, "report", START);
    // The browser opens its search with some of these keys, or shows its bookmarks.
    await page.evaluate(() => {
      window.left = [];
      addEventListener("keydown", (event) => {
        const tool = !["Control", "Meta", "Shift"].includes(event.key) && event.key !== "z";
        if (tool && !event.defaultPrevented) window.left.push(event.key);
      });
    });
    for (const [keys, expected] of [
      ["ControlOrMeta+b", TOOLS[1][1]],
      ["ControlOrMeta+i", TOOLS[2][1]],
      ["ControlOrMeta+Shift+Digit8", TOOLS[3][1]],
      ["ControlOrMeta+Shift+Digit7", TOOLS[4][1]],
    ]) {
      await choose(page, "report", "tide");
      await page.keyboard.press(keys);
      await is(() => text(page, "report").inputValue(), expected, keys);
      await undo(page);
      await is(() => text(page, "report").inputValue(), START, keys);
    }
    assert.deepEqual(await page.evaluate(() => window.left), []);
    // A screen reader and the small text beside the pointer say the keys.
    assert.match(
      await tool(page, "report", "Bold").getAttribute("aria-keyshortcuts"),
      /^(?:Control|Meta)\+B$/,
    );
    assert.match(await tool(page, "report", "Bold").getAttribute("title"), /^Bold \(/);
    // Tab leaves the text, so nobody is caught in it.
    await text(page, "report").focus();
    await page.keyboard.press("Tab");
    await is(async () => (await at(page)) === "Report", false);
  },
  async "a list goes on by itself and an empty line ends it"({ page, open }) {
    await open("/editor");
    await text(page, "report").focus();
    await page.keyboard.type("- rope");
    await page.keyboard.press("Enter");
    await page.keyboard.type("lamp");
    await is(() => text(page, "report").inputValue(), "- rope\n- lamp");
    await page.keyboard.press("Enter");
    await is(() => text(page, "report").inputValue(), "- rope\n- lamp\n- ");
    await page.keyboard.press("Enter");
    await page.keyboard.type("9. nine");
    await is(() => text(page, "report").inputValue(), "- rope\n- lamp\n9. nine");
    await page.keyboard.press("Enter");
    await page.keyboard.type("ten");
    await is(() => text(page, "report").inputValue(), "- rope\n- lamp\n9. nine\n10. ten");
    // Undo takes back the sign that came by itself as well.
    await undo(page);
    await is(async () => (await text(page, "report").inputValue()).endsWith("10. ten"), false);
  },
  async "the Enter of a phone goes on with a list too"({ page, open }) {
    await open("/editor");
    await write(page, "report", "- rope");
    // The keyboard of a phone says nothing about the key. Only the new line arrives.
    await page.evaluate(() => {
      const field = document.activeElement;
      field.setRangeText("\n", field.value.length, field.value.length, "end");
      field.dispatchEvent(
        new InputEvent("input", { bubbles: true, inputType: "insertLineBreak", data: null }),
      );
    });
    await is(() => text(page, "report").inputValue(), "- rope\n- ");
    await page.keyboard.type("lamp");
    await is(() => text(page, "report").inputValue(), "- rope\n- lamp");
  },
  "a page of the web comes in as its words": copying(async ({ page, open }) => {
    await open("/editor");
    await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector("#foreign"));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    });
    await page.keyboard.press("ControlOrMeta+c");
    await text(page, "report").focus();
    await page.keyboard.press("ControlOrMeta+v");
    await is(
      async () => /Tides today\s+High at nine\./.test(await text(page, "report").inputValue()),
      true,
    );
    const pasted = await text(page, "report").inputValue();
    // The page has a sign inside "today" that shows where the word may break.
    assert.doesNotMatch(pasted, /<|style|script|onclick|\u00ad/);
    await undo(page);
    await is(() => text(page, "report").inputValue(), "");
    assert.equal(await page.evaluate(() => window.hit), undefined);
  }),
  async "what a word processor puts on the clipboard loses its foreign signs"({ page, open }) {
    await open("/editor");
    await write(page, "report", "Before ");
    await page.evaluate((firefox) => {
      const words = "\u2022\tRope\r\n\u2022\tLamp\u200b\r\n";
      const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office"><p class=MsoNormal>Rope</p></html>`;
      const data = new DataTransfer();
      data.setData("text/plain", words);
      data.setData("text/html", html);
      const event = new ClipboardEvent(
        "paste",
        firefox
          ? { bubbles: true, cancelable: true, dataType: "text/plain", data: words }
          : { bubbles: true, cancelable: true, clipboardData: data },
      );
      document.activeElement.dispatchEvent(event);
    }, browserName === "firefox");
    await is(async () => /Rope/.test(await text(page, "report").inputValue()), true);
    const pasted = await text(page, "report").inputValue();
    assert.doesNotMatch(pasted, /[\r\u200b\u2022<]|Mso/);
    assert.match(pasted, /^Before /);
    await undo(page);
    await is(() => text(page, "report").inputValue(), "Before ");
  },
  async "an address on chosen words makes them a link"({ page, open }) {
    await open("/editor");
    await write(page, "report", START);
    await choose(page, "report", "High tide");
    await page.keyboard.press("ControlOrMeta+k");
    const question = page.getByRole("dialog", { name: "Insert a link" });
    await is(() => question.getByLabel("Words").inputValue(), "High tide");
    // The words are there, so the address is asked first.
    await is(() => at(page), "Address");
    await page.keyboard.press("Enter");
    await is(
      () => question.locator(".jsy-field__error").allInnerTexts(),
      ["Use an address that starts with https:// or with a slash."],
    );
    await page.keyboard.type("javascript:alert(1)");
    await page.keyboard.press("Enter");
    await is(() => question.count(), 1);
    await question.getByLabel("Address").fill("www.tides.test/high tide");
    await page.keyboard.press("Enter");
    await is(() => question.count(), 0);
    await is(
      () => text(page, "report").inputValue(),
      "[High tide](https://www.tides.test/high%20tide)\nLow tide",
    );
    await is(() => at(page), "Report");
    // The form around the editor was not sent.
    assert.equal(await page.locator("#sent").innerText(), "0");
    await undo(page);
    await is(() => text(page, "report").inputValue(), START);

    // Whoever leaves the question finds the text and the same words as before.
    await choose(page, "report", "Low");
    await tool(page, "report", "Link").click();
    await is(() => question.count(), 1);
    await page.keyboard.press("Escape");
    await is(() => question.count(), 0);
    await is(() => at(page), "Report");
    assert.equal(await chosen(page, "report"), "Low");
    assert.equal(await text(page, "report").inputValue(), START);
  },
  async "a picture asks what somebody would see"({ page, open }) {
    await open("/editor");
    await write(page, "report", "Look: ");
    await tool(page, "report", "Picture").click();
    const question = page.getByRole("dialog", { name: "Insert a picture" });
    await is(() => question.count(), 1);
    await question.getByLabel("Address").fill("/pictures/pier.jpg");
    await question.getByRole("button", { name: "Insert", exact: true }).click();
    await is(() => question.count(), 1);
    await is(() => question.locator(".jsy-field__error").count(), 1);
    await is(async () => (await at(page)).startsWith("Description"), true);
    await page.keyboard.type("The pier [at] noon");
    await question.getByRole("button", { name: "Insert", exact: true }).click();
    await is(() => question.count(), 0);
    await tool(page, "report", "Preview").click();
    const picture = preview(page, "report").locator("img");
    await is(() => picture.getAttribute("alt"), "The pier [at] noon");
    assert.equal(await picture.getAttribute("src"), "/pictures/pier.jpg");
  },
  async "a script in the text is a few words"({ page, open }) {
    await open("/editor");
    await page.locator("#hostile").click();
    await tool(page, "report", "Preview").click();
    const view = preview(page, "report");
    await is(
      async () => (await view.innerText()).includes("<script>window.hit = 1</script>"),
      true,
    );
    assert.deepEqual(
      await view.evaluate((it) => ({
        foreign: it.querySelectorAll("script, img, iframe, [onerror], [onclick], [style]").length,
        links: Array.from(it.querySelectorAll("a"), ({ href }) => href),
      })),
      { foreign: 0, links: [] },
    );
    assert.match(await view.innerText(), /onerror="window\.hit = 2"/);
    assert.equal(await page.evaluate(() => window.hit), undefined);
  },
  async "the preview shows headings, lists and links in the level of the page"({ page, open }) {
    await open("/editor");
    await tool(page, "report", "Preview").click();
    await is(() => page.locator("#shown").innerText(), "The preview is on");
    await write(
      page,
      "report",
      "# Tides\n\nHigh at **nine** and [more](/tides).\n\n3. rope\n4. lamp\n\n> Mind the step\n\n```\n<b>\n```",
    );
    const view = preview(page, "report");
    await is(() => view.locator("h4").innerText(), "Tides");
    assert.deepEqual(
      [
        await view.locator("h1, h2, h3").count(),
        await view.locator("strong").innerText(),
        await view.locator("ol").getAttribute("start"),
        await view.locator("li").allInnerTexts(),
        await view.locator("blockquote").innerText(),
        await view.locator("pre").innerText(),
      ],
      [0, "nine", "3", ["rope", "lamp"], "Mind the step", "<b>"],
    );
    // A text that begins with the second sign has the same level, so no level is left out.
    await text(page, "report").press("ControlOrMeta+a");
    await page.keyboard.insertText("## Low tide\n\nAt six.\n\n### At noon\n\n[more](/tides)");
    await is(() => view.locator("h4").innerText(), "Low tide");
    assert.equal(await view.locator("h5").innerText(), "At noon");
    // A press on a link of the preview never takes the text away.
    const link = view.getByRole("link", { name: "more" });
    assert.equal(await link.getAttribute("target"), "_blank");
    await tool(page, "report", "Preview").click();
    await is(() => view.isVisible(), false);
    await is(() => page.locator("#shown").innerText(), "Only the text");
  },
  async "words, limit and saving stand below the text, and a failed save loses nothing"({
    page,
    open,
  }) {
    await open("/editor");
    const LONGER = "The pier is closed on Friday. Please use the ferry.";
    await is(() => count(page, "notice"), "6 words · 1 minute to read · 29 of 120 characters");
    await is(async () => (await footer(page, "notice").innerText()).includes("No changes"), true);
    await page.locator("#refuse").click();
    await text(page, "notice").press("ControlOrMeta+End");
    await page.keyboard.insertText(" Please use the ferry.");
    await is(
      async () => (await footer(page, "notice").innerText()).includes("Not saved yet"),
      true,
    );
    await page.keyboard.press("ControlOrMeta+s");
    await is(
      async () => (await footer(page, "notice").innerText()).includes("The server is full."),
      true,
    );
    await is(() => spoken(page, "notice"), "The server is full.");
    assert.equal(await text(page, "notice").inputValue(), LONGER);
    // The way out stands beside the reason, and only once.
    assert.equal(await part(page, "notice").getByRole("button", { name: "Try again" }).count(), 1);

    // The words are still there after the page was loaded again.
    await is(async () => (await keptBy(page)).includes("Please use the ferry."), true);
    page.once("dialog", (dialog) => dialog.accept());
    await page.reload();
    await is(() => text(page, "notice").inputValue(), LONGER);
    await is(
      async () =>
        (await footer(page, "notice").innerText()).includes(
          "Unsaved changes from your last visit are back.",
        ),
      true,
    );
    await part(page, "notice").getByRole("button", { name: "Save", exact: true }).click();
    await is(() => page.locator("#stored").innerText(), LONGER);
    await is(() => spoken(page, "notice"), "Saved");
    await is(async () => (await keptBy(page)).includes("Please use the ferry."), false);
  },
  async "too many letters stay, and the editor says it once"({ page, open }) {
    await open("/editor");
    await text(page, "notice").focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText("a".repeat(118));
    await is(() => count(page, "notice"), "1 word · 1 minute to read · 118 of 120 characters");
    assert.equal(await spoken(page, "notice"), "");
    await part(page, "notice").evaluate((it) => {
      const output = it.querySelector("output");
      window.said = [];
      new MutationObserver(() => window.said.push(output.textContent.trim())).observe(output, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
    await page.keyboard.type("bcd", { delay: 30 });
    // The editor says it with the drawing. Two letters more before that would be said together.
    await is(() => count(page, "notice"), "1 word · 1 minute to read · 1 character too many");
    await page.keyboard.type("ef", { delay: 30 });
    await is(() => count(page, "notice"), "1 word · 1 minute to read · 3 characters too many");
    assert.deepEqual(await page.evaluate(() => window.said), ["1 character too many"]);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await is(() => text(page, "notice").getAttribute("aria-invalid"), "true");
  },
  async "an application shows its own preview and finds its own picture"({ page, open }) {
    await open("/editor");
    const bar = part(page, "card").getByRole("toolbar");
    assert.deepEqual(
      await bar
        .getByRole("button")
        .evaluateAll((all) =>
          all.map((it) => it.getAttribute("aria-label") ?? it.textContent.trim()),
        ),
      ["Bold", "Picture", "Preview", "Fill the window"],
    );
    await tool(page, "card", "Preview").click();
    await is(() => page.locator("#own").innerText(), "As a postcard: Greetings");
    await text(page, "card").press("ControlOrMeta+End");
    await tool(page, "card", "Picture").click();
    const EXPECTED = "Greetings![The pier at noon](/pictures/pier.jpg)";
    await is(() => text(page, "card").inputValue(), EXPECTED);
    await is(() => page.locator("#own").innerText(), `As a postcard: ${EXPECTED}`);
    // Somebody who leaves the pictures of the application finds the text as it was.
    await tool(page, "card", "Picture").click();
    await is(() => at(page), "Card");
    assert.equal(await text(page, "card").inputValue(), EXPECTED);
    assert.equal(await page.getByRole("dialog").count(), 0);
  },
  async "the full window keeps the text, and Escape gives the page back"({ page, open }) {
    await open("/editor");
    await write(page, "report", "tide\n".repeat(200));
    await choose(page, "report", "tide", false);
    await tool(page, "report", "Fill the window").click();
    const frame = part(page, "report").locator(".jsy-editor");
    await is(
      () =>
        frame.evaluate((it) => {
          const { width, height } = it.getBoundingClientRect();
          // The scroll bar of the page stays beside it, as with every dialog.
          const room = document.documentElement.clientWidth;
          return [Math.round(width) === room, Math.round(height) === innerHeight];
        }),
      [true, true],
    );
    await is(() => at(page), "Report");
    // Nothing behind it can be reached.
    for (let turn = 0; turn < 8; turn += 1) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(
        () =>
          document.activeElement === document.body ||
          document.activeElement.closest("jsy-editor")?.id === "report",
      );
      assert.ok(inside, `${await at(page)} has the focus after ${turn + 1} times Tab`);
    }
    // Safari puts the cursor to the first letter when Tab comes into a text.
    await choose(page, "report", "tide", false);
    await page.keyboard.insertText("!");
    await page.keyboard.press("Escape");
    await is(() => frame.getAttribute("popover"), null);
    await is(() => at(page), "Report");
    assert.ok((await text(page, "report").inputValue()).startsWith("tide!\n"));
    await is(() => page.locator("h1").evaluate((it) => !!it.closest("[inert]")), false);
    await page.locator("#other").click();
    await is(() => text(page, "report").inputValue(), "Another text.");
  },
  async "the tools are one stop for Tab, and the arrows walk"({ page, open }) {
    await open("/editor");
    await text(page, "card").focus();
    await page.keyboard.press("Shift+Tab");
    await is(() => at(page), "Bold");
    await page.keyboard.press("ArrowRight");
    await is(() => at(page), "Picture");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await is(() => at(page), "Fill the window");
    await page.keyboard.press("ArrowRight");
    await is(() => at(page), "Bold");
    await page.keyboard.press("ArrowLeft");
    await is(() => at(page), "Fill the window");
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    // A tool that was used with the keys gives the text back, where the person goes on.
    await is(() => at(page), "Card");
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    await tool(page, "card", "Bold").focus();
    await page.keyboard.press("ArrowLeft");
    await is(() => at(page), "Picture");
    // Whoever comes back finds the tool that they left.
    await page.keyboard.press("Tab");
    await is(() => at(page), "Card");
    await page.keyboard.press("Shift+Tab");
    await is(() => at(page), "Picture");
  },
  async "somebody who writes keeps the place when the text comes from outside"({ page, open }) {
    await open("/editor");
    await write(page, "report", "High tide at nine");
    await choose(page, "report", "High", false);
    await page.locator("#other").evaluate((it) => it.click());
    await is(() => text(page, "report").inputValue(), "Another text.");
    assert.equal(await text(page, "report").evaluate((it) => it.selectionStart), 4);
    assert.equal(await at(page), "Report");
  },
  async "an editor that must have a text says so when somebody leaves it empty"({ page, open }) {
    await open("/editor");
    const problems = () => part(page, "report").locator(".jsy-field__error").allInnerTexts();
    await text(page, "report").focus();
    // The tools belong to the editor, so a walk to them is no leaving.
    await page.keyboard.press("Shift+Tab");
    await page.waitForTimeout(100);
    assert.deepEqual(await problems(), []);
    await page.locator("#book").focus();
    await is(async () => (await problems()).length, 1);
    await is(() => text(page, "report").getAttribute("aria-invalid"), "true");
  },
  async "an editor on a phone fits, and a tool works while the preview is open"({ page, open }) {
    await page.setViewportSize({ width: 390, height: 844 });
    await open("/editor");
    await write(page, "report", "High tide");
    await choose(page, "report", "tide");
    await tool(page, "report", "Preview").tap();
    // There is only room for one of them.
    await is(() => text(page, "report").isVisible(), false);
    await is(() => preview(page, "report").innerText(), "High tide");
    await tool(page, "report", "Bold").tap();
    await is(() => text(page, "report").inputValue(), "High **tide**");
    await is(() => text(page, "report").isVisible(), true);
    assert.deepEqual(await cutOff(page), []);
    await tool(page, "report", "Fill the window").tap();
    await is(() => part(page, "report").locator(".jsy-editor").getAttribute("popover"), "manual");
    assert.deepEqual(await cutOff(page), []);
  },
  async "twenty thousand words are counted, shown and changed"({ page, open }) {
    await open("/editor");
    await page.locator("#book").click();
    await is(
      async () => (await count(page, "report")).replaceAll(/[^\d ·a-z]/g, ""),
      "20007 words · 100 minutes to read",
    );
    await page.evaluate(() => {
      globalThis.pieces = 0;
      const insert = Node.prototype.insertBefore;
      Node.prototype.insertBefore = function (...parts) {
        if (this.isConnected) globalThis.pieces += 1;
        return insert.apply(this, parts);
      };
    });
    await tool(page, "report", "Preview").click();
    await is(() => preview(page, "report").locator("p").count(), 741);
    // The text comes into the page as one piece. Part by part it takes many seconds in Safari.
    const pieces = await page.evaluate(() => globalThis.pieces);
    assert.ok(pieces > 0 && pieces < 100, `${pieces} pieces for 741 paragraphs`);
    await text(page, "report").press("ControlOrMeta+End");
    await page.keyboard.insertText("The end.");
    await is(() => preview(page, "report").locator("p").last().innerText(), "The end.");
    // The paragraphs before it are still the same elements.
    await preview(page, "report")
      .locator("p")
      .first()
      .evaluate((it) => {
        it.dataset.mark = "first";
      });
    await page.keyboard.insertText(" Good night.");
    await is(() => preview(page, "report").locator("p").last().innerText(), "The end. Good night.");
    assert.equal(
      await preview(page, "report").locator("p").first().getAttribute("data-mark"),
      "first",
    );
  },
};

/** How long the page is busy from a letter to the next picture. */
const letter = (page) =>
  page.evaluate(
    () =>
      new Promise((done) => {
        const from = performance.now();
        document.execCommand("insertText", false, "a");
        requestAnimationFrame(() => setTimeout(() => done(performance.now() - from)));
      }),
  );

/** Goes to the end of a text of twenty thousand words, first alone and then beside its preview. */
const inBook = async ({ page, open }, look) => {
  await open("/editor");
  await page.locator("#book").click();
  // The end is somewhere else before the page has drawn the book.
  await is(async () => (await text(page, "report").inputValue()).length > 100_000, true);
  await text(page, "report").press("ControlOrMeta+End");
  await look("text");
  await tool(page, "report", "Preview").click();
  // The letters typed before stand in a paragraph of their own at the end.
  await is(() => preview(page, "report").locator("p").count(), 742);
  await text(page, "report").focus();
  await look("preview");
};

/** Real times, by hand on a quiet computer: PARTS_TIMES=1. Another program would decide about them. */
const times = {
  async "the time that a letter in twenty thousand words needs"(tools) {
    const { page } = tools;
    const times = {};
    await inBook(tools, async (view) => {
      const all = [];
      for (let turn = 0; turn < 15; turn += 1) {
        all.push(await letter(page));
        await page.waitForTimeout(60);
      }
      times[view] = all.sort((a, b) => a - b)[7];
    });
    console.log(
      `A letter in 20,000 words: ${times.text.toFixed(0)} ms, with the preview ${times.preview.toFixed(0)} ms`,
    );
    assert.ok(times.text < 100, `${times.text} ms`);
    assert.ok(times.preview < 200, `${times.preview} ms`);
  },
};

export const speed = {
  async "a letter in twenty thousand words is there at once"(tools) {
    const { page } = tools;
    // Every letter reads the lines of the whole text, but only the paragraph with the letter is new.
    const limits = {
      text: { changed: 10, styled: 60, steps: 26_000 },
      preview: { changed: 80, styled: 100, steps: 230_000 },
    };
    // The preview is drawn after the letter, so a letter ends when it stands there too.
    const whole = async (view) => {
      await letter(page);
      if (view === "text") return;
      const last = (await text(page, "report").inputValue()).split("\n").at(-1);
      await is(() => preview(page, "report").locator("p").last().innerText(), last);
    };
    await countSteps(page);
    await inBook(tools, async (view) => {
      await whole(view);
      const { changed, styled } = await work(page, () => whole(view));
      const count = async () => (await steps(page, () => whole(view))) ?? 0;
      const done = { changed, styled, steps: await count() };
      console.log(`   a letter in 20,000 words, ${view}:`, JSON.stringify(done));
      assert.deepEqual(tooMuch(done, limits[view]), [], view);
      if (view === "text" || browserName !== "chromium") return;
      // A slow version. The numbers above prove nothing unless it is noticed.
      await text(page, "report").evaluate((it) =>
        it.addEventListener("input", () => {
          let words = 0;
          for (const word of it.value.split(" ")) words += word ? 1 : 0;
          it.dataset.words = words;
        }),
      );
      const slow = { steps: await count() };
      assert.ok(tooMuch(slow, { steps: limits.preview.steps }).length, JSON.stringify(slow));
    });
  },
  ...(process.env.PARTS_TIMES ? times : {}),
};
