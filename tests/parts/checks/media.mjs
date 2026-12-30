// Films, pictures, reading, questions and sharing on /media.
import assert from "node:assert/strict";
import { playsAfter, serveFilm, stoppedAt, youtube } from "../../films.mjs";
import { is } from "../../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const said = (page, id) => page.locator(`#${id}`).textContent();

/** The page with its films. "kind" is what the player of YouTube does. */
async function start(page, open, kind) {
  await page.route(/\/films\/(?:north-basin|south-quay)\.webm$/, (route) =>
    serveFilm(route, `.cache/guide/films/${route.request().url().split("/").at(-1)}`),
  );
  const site = await youtube(page, kind);
  await open("/media");
  return site;
}

export const checks = {
  async "the page about media is taken over from the server"({ page, open }) {
    const site = await start(page, open);
    const taken = await page.evaluate(() => ({
      same: document.querySelector("main h1").fromServer,
      ids: Array.from(document.querySelectorAll("[id]"), (node) => node.id),
    }));
    assert.equal(taken.same, true);
    assert.equal(new Set(taken.ids).size, taken.ids.length, "An ID is there twice");
    assert.equal(site.asked.length, 0, "The other site was asked");
  },

  async "the next file plays when the first is missing"({ page, open }) {
    await start(page, open);
    const own = page.locator("#own-film");
    await is(() => stoppedAt(own, 2), true);
    await button(own, "Go to 0:03").press("Enter");
    await is(() => stoppedAt(own, 3), true);
    await page.locator("#start").click();
    await is(() => playsAfter(own, 3), true);
    // Another cut starts at the place that the page asks for.
    await page.locator("#other-cut").click();
    await is(() => stoppedAt(own, 2), true);
    await is(() => own.locator("video").evaluate((video) => video.duration), 16);
  },
  async "a broadcast says that it is live and that it has no captions"({ page, open }) {
    await start(page, open);
    const live = page.locator("#live");
    await live.getByRole("heading", { name: "The harbour now", level: 2 }).waitFor();
    await live.getByText("Live", { exact: true }).waitFor();
    await live.getByText("This film has no captions.").waitFor();
    await button(live, "Play The harbour now").waitFor();
  },
  async "a theatre that opens stops the film behind it"({ page, open }) {
    await start(page, open);
    const own = page.locator("#own-film");
    const pauses = () => own.locator("video").evaluate((video) => video.paused);
    await page.locator("#start").click();
    await is(() => playsAfter(own, 2), true);
    await page.locator("#enter").click();
    await is(pauses, true);
    await button(page.locator("#theatre"), "Leave").click();
    await page.locator("#start").click();
    await is(pauses, false);
  },
  async "an own film and one from YouTube never play together"({ page, open }) {
    await start(page, open);
    const own = page.locator("#own-film");
    const outside = page.locator("#outside");
    await page.locator("#start").click();
    await is(() => playsAfter(own, 2), true);
    await outside.getByRole("button", { name: /^Play Big Buck Bunny/ }).press("Enter");
    const inside = outside.frameLocator("iframe").locator("#time");
    await is(() => inside.textContent(), "0 1");
    await is(() => own.locator("video").evaluate((video) => video.paused), true);
    await page.locator("#start").click();
    await is(() => inside.textContent(), "0 2");
    await is(() => playsAfter(own, 2), true);
  },
  async "a removed film says so and offers what the page has instead"({ page, open }) {
    await start(page, open, "gone");
    const outside = page.locator("#outside");
    await outside.getByRole("button", { name: /^Play Big Buck Bunny/ }).press("Enter");
    await outside.getByRole("heading", { name: "This film is no longer available" }).waitFor();
    await is(() => focused(outside.getByRole("link", { name: "See the timetable" })), true);
    await is(() => outside.locator("iframe").count(), 0);
  },
  async "the box asks for a consent and waits for the answer"({ page, open }) {
    const site = await start(page, open);
    const box = page.locator("#outside").getByRole("checkbox");
    await box.press("Space");
    await is(() => said(page, "asked"), "true");
    // This page keeps its answer at no.
    await is(() => box.isChecked(), false);
    assert.equal(site.asked.length, 0, "The other site was asked");
  },

  async "arrows follow the direction of the page and a picture can disappear"({ page, open }) {
    await start(page, open);
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    const dialog = page.getByRole("dialog", { name: "Pictures" });
    await page.getByRole("link", { name: "Enlarge A teal field" }).press("Enter");
    await dialog.getByText("A teal field", { exact: true }).waitFor();
    await page.keyboard.press("ArrowLeft");
    await dialog.getByText("A coral field", { exact: true }).waitFor();
    await page.keyboard.press("ArrowRight");
    await dialog.getByText("A teal field", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await is(() => dialog.isVisible(), false);
    await page.getByRole("link", { name: "Enlarge A coral field" }).press("Enter");
    await dialog.getByText("A coral field", { exact: true }).waitFor();
    // The application removes the picture while someone looks at it.
    await page.locator("#remove").evaluate((button) => button.click());
    await is(() => dialog.isVisible(), false);
    await is(() => page.evaluate(() => document.activeElement === document.body), false);
  },

  async "the contents follow a pane that scrolls inside the page"({ page, open }) {
    await start(page, open);
    const pane = page.locator("#pane");
    const current = () => pane.locator('nav a[aria-current="location"]').innerText();
    await pane.evaluate((node) => {
      node.style.cssText = "block-size: 300px; overflow: auto";
      node.scrollIntoView();
    });
    for (const part of ["water", "rock", "wind"]) {
      await pane.evaluate((node, id) => {
        const heading = document.getElementById(id);
        node.scrollTop += heading.getBoundingClientRect().top - node.getBoundingClientRect().top;
      }, part);
      await is(current, `About ${part}`);
    }
    const box = pane.getByRole("checkbox", { name: "Read · About wind" });
    await box.press("Space");
    await is(() => said(page, "refused"), "wind");
    await is(() => box.isChecked(), false);
  },

  async "a question keeps its answer until the form is emptied"({ page, open }) {
    await start(page, open);
    const quiz = page.locator("#quiz");
    const choice = quiz.getByRole("radio", { name: "This one" });
    await choice.press("Space");
    await button(quiz, "Check the answer").press("Enter");
    await quiz.getByText("Right", { exact: true }).waitFor();
    await page.locator("#again").click();
    await is(() => choice.isChecked(), true);
    await quiz.getByText("Right", { exact: true }).waitFor();
    await button(quiz, "Empty the form").click();
    await quiz.getByText("Choose one answer.").waitFor();
    await is(() => choice.isChecked(), false);
  },
  async "the next card starts with its question"({ page, open }) {
    await start(page, open);
    const card = page.locator("#recall").getByRole("button");
    await card.press("Enter");
    await is(() => card.getAttribute("aria-expanded"), "true");
    await page.locator("#next-card").click();
    await is(() => card.getAttribute("aria-expanded"), "false");
    await is(async () => /Two/.test(await card.ariaSnapshot()), false);
  },

  async "a button saves one thing, and a refused history stays off"({ page, open }) {
    await start(page, open);
    const save = page.locator("#saved");
    await save.press("Space");
    await is(() => save.getAttribute("aria-pressed"), "true");
    await is(() => said(page, "is-saved"), "true");
    const remember = page.locator("#history").getByRole("checkbox");
    await remember.click();
    await is(() => remember.isChecked(), false);
  },

  async "without HTTPS a link is still copied, and at worst selected"({ page, open, context }) {
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: undefined });
    });
    await start(page, open);
    const share = page.locator("#share");
    const copy = button(share, "Copy link");
    await copy.press("Enter");
    await share.getByText("Link copied", { exact: true }).waitFor();
    await is(() => focused(copy), true);
    await page.evaluate(() => {
      document.execCommand = () => false;
    });
    await copy.press("Enter");
    await share.getByText("Selected. Press Ctrl+C to copy.").waitFor();
    // Older versions of Firefox leave the words of a field out of getSelection().
    const chosen = ({ value, selectionStart, selectionEnd }) =>
      value.slice(selectionStart, selectionEnd);
    const address = share.getByRole("textbox", { name: "Link" });
    await is(() => address.evaluate(chosen), "https://example.org/pier");
    await is(() => focused(address), true);
  },
  async "the device can take the link, and closing its list is no failure"(tools) {
    const { page, open, context } = tools;
    await context.addInitScript(() => {
      window.reply = [];
      window.sent = [];
      const share = (data) =>
        new Promise((resolve, reject) => {
          window.sent.push(data);
          window.reply.push({ resolve, reject });
        });
      Object.defineProperty(navigator, "share", { value: share });
    });
    await start(page, open);
    const share = page.locator("#share");
    const press = button(share, "Share");
    await press.press("Enter");
    await share.getByText("Opening", { exact: true }).waitFor();
    await is(() => press.getAttribute("aria-disabled"), "true");
    await page.evaluate(() => window.reply[0].reject(new DOMException("Closed", "AbortError")));
    await is(() => share.locator("output").textContent(), "");
    await is(() => focused(press), true);
    await press.press("Enter");
    await page.evaluate(() => window.reply[1].reject(new DOMException("No", "NotAllowedError")));
    await share.getByText("That did not work. Copy the link instead.").waitFor();
    await press.press("Enter");
    await page.evaluate(() => window.reply[2].resolve());
    await is(() => said(page, "said"), "shared");
    await is(() => page.evaluate(() => window.sent.at(-1)), {
      title: "The pier",
      url: "https://example.org/pier",
    });
  },
  async "two notes on one point stand apart, open their cards, and a new one stays exact"({
    page,
    open,
  }) {
    await open("/media");
    const notes = page.locator("#notes");
    await notes.scrollIntoViewIfNeeded();
    const middle = async (locator) => {
      const { x, width } = await locator.boundingBox();
      return Math.round(x + width / 2);
    };
    const [first, second] = [1, 2].map((note) =>
      notes.getByRole("button", { name: `Note ${note}` }),
    );
    const { x, width } = await notes.boundingBox();
    await is(async () => (await middle(second)) - (await middle(first)) >= 27, true);
    // What is being placed shows its real point and pushes nothing.
    assert.equal(await middle(notes.locator("#placing")), Math.round(x + width * 0.4));
    await second.click();
    await page.getByRole("dialog", { name: "Note 2" }).getByText("Words of note 2").waitFor();
    await page.keyboard.press("Escape");
    await first.click({ position: { x: 4, y: 14 } });
    await page.getByRole("dialog", { name: "Note 1" }).getByText("Words of note 1").waitFor();
  },
};
