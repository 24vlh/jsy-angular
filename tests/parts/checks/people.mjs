import assert from "node:assert/strict";
import { is } from "../../runner.mjs";

const until = (page, check, argument) => page.waitForFunction(check, argument);
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const log = (page, text) => page.locator("#log", { hasText: text }).waitFor();
const address = (name) => [name, "example.invalid"].join("@");
const focusIn = (page, selector) =>
  until(page, (place) => !!document.activeElement?.closest(place), selector);
const notice = (page) => page.locator("section.jsy-consent");
const files = (...list) =>
  list.map(([name, size]) => ({ name, mimeType: "text/plain", buffer: Buffer.alloc(size, "a") }));

/** Open the page with an answer, so that the question covers nothing. */
async function start(page, open) {
  await open("/people");
  await button(page, "Refuse all").click();
  await notice(page).waitFor({ state: "hidden" });
}

/** One comment, with its menu. */
const comment = (page, id) => page.locator(`#comment-${id}`);
async function choose(page, id, command) {
  await comment(page, id)
    .getByRole("button", { name: /^More for/ })
    .click();
  await page.getByRole("menuitem", { name: command }).click();
}

export const checks = {
  async "the page about people is taken over from the server"({ page, open }) {
    await open("/people");
    const taken = await page.evaluate(() => ({
      same: document.querySelector("main h1").fromServer,
      ids: Array.from(document.querySelectorAll("[id]"), (node) => node.id),
    }));
    assert.equal(taken.same, true);
    assert.equal(new Set(taken.ids).size, taken.ids.length, "An ID is there twice");
  },

  async "nothing optional runs before an answer or after a refusal"({ page, open }) {
    await open("/people");
    await notice(page).waitFor();
    await is(async () => page.locator("#starts").textContent(), "0 started, 0 stopped");
    await is(async () => page.locator("#film, #counted").count(), 0);
    const boxes = await Promise.all(
      ["Refuse all", "Accept all"].map((name) => button(page, name).boundingBox()),
    );
    assert.equal(boxes[0].height, boxes[1].height);
    assert.ok(Math.abs(boxes[0].width - boxes[1].width) < 40, "One answer is much larger");
    // The question does not block the page.
    await button(page, "Something happens").click();
    await button(page, "Refuse all").click();
    await notice(page).waitFor({ state: "hidden" });
    await focusIn(page, "#privacy");
    await open("/people");
    await page.locator("#quiet").waitFor();
    await is(async () => notice(page).isVisible(), false);
    await is(async () => page.locator("#starts").textContent(), "0 started, 0 stopped");
  },
  async "a choice for each purpose is kept and can change"({ page, open }) {
    await open("/people");
    await notice(page).locator("summary").focus();
    await page.keyboard.press("Enter");
    const visits = page.getByRole("switch", { name: "Counting visits" });
    await is(async () => visits.isChecked(), false);
    await visits.focus();
    await page.keyboard.press("Space");
    await button(page, "Save my choice").click();
    await page.locator("#counted").waitFor();
    await is(async () => page.locator("#starts").textContent(), "1 started, 0 stopped");
    await button(page, "Allow: Films").waitFor();
    await open("/people");
    await page.locator("#counted").waitFor();
    await page.locator("#privacy").click();
    await until(page, () => document.activeElement?.matches(".jsy-consent h2"));
    await is(async () => visits.isChecked(), true);
    await page.keyboard.press("Escape");
    await notice(page).waitFor({ state: "hidden" });
    await focusIn(page, "#privacy");
    await page.keyboard.press("Enter");
    await button(page, "Refuse all").click();
    await page.locator("#quiet").waitFor();
    await is(async () => page.locator("#starts").textContent(), "1 started, 1 stopped");
  },
  async "a film can be allowed where it waits"({ page, open }) {
    await open("/people");
    await button(page, "Allow: Films").focus();
    await page.keyboard.press("Enter");
    await page.locator("#film").waitFor();
    await focusIn(page, ".jsy-gate");
    await page.keyboard.press("Tab");
    await until(page, () => document.activeElement?.matches("#film a"));
    // The other purpose is still open.
    await is(async () => notice(page).isVisible(), true);
    await is(async () => page.locator("#counted").count(), 0);
  },

  async "a short form explains, keeps the entry and answers in its place"({ page, open }) {
    await start(page, open);
    const form = page.getByRole("form", { name: "The harbour letter" });
    const field = form.getByLabel("Email address");
    const send = button(form, "Send");
    await send.click();
    await focusIn(page, "input[name=email]");
    await is(async () => field.getAttribute("aria-invalid"), "true");
    await field.fill("ines");
    await page.keyboard.press("Enter");
    await is(async () => field.getAttribute("aria-invalid"), "true");
    await field.fill(address("full"));
    await send.click();
    await form.getByText("The list is full today.").waitFor();
    await is(async () => field.inputValue(), address("full"));
    await field.fill(address("known"));
    await page.keyboard.press("Enter");
    await page.getByText("You are already on the list").waitFor();
    await focusIn(page, ".jsy-short-form__answer");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await focusIn(page, "input[name=email]");
    await page.keyboard.insertText(address("ines"));
    await page.keyboard.press("Enter");
    await page.getByText(`We sent a link to ${address("ines")}.`).waitFor();
  },

  async "a passkey says what happened and leads on"({ page, open }) {
    await start(page, open);
    const area = page.locator("jsy-passkey");
    const use = button(area, "Sign in with a passkey");
    await is(async () => use.evaluate((node) => node.matches(".jsy-button--primary")), true);
    const told = [
      ["cancelled", "No passkey was used"],
      ["unknown", "This passkey no longer works here"],
      ["offline", "The harbour does not answer."],
    ];
    for (const [way, words] of told) {
      await page.locator("#way").selectOption(way);
      await use.click();
      await area.getByText(words).waitFor();
      await focusIn(page, ".jsy-notice");
    }
    await page.locator("#way").selectOption("slow");
    await use.click();
    await area.getByText("Waiting for your device", { exact: true }).waitFor();
    await button(area, "Stop waiting").click();
    await area.getByText("No passkey was used").waitFor();
    await page.locator("#way").selectOption("done");
    await use.click();
    await page.getByRole("heading", { name: "Enter the code" }).waitFor();
    await until(page, () => document.activeElement?.textContent === "Enter the code");
  },
  async "a pasted code loses its spaces and the last digit sends it"({ page, open }) {
    await start(page, open);
    await page.locator("#way").selectOption("done");
    await button(page, "Sign in with a passkey").click();
    const field = page.getByLabel("Code from the message");
    await field.focus();
    await page.keyboard.insertText("246 811");
    await is(async () => field.inputValue(), "246811");
    await page.getByText("This code is not right.").waitFor();
    // The wrong digits are marked, so typing replaces them.
    await until(page, () => {
      const field = document.activeElement;
      return field?.selectionStart === 0 && field.selectionEnd === 6;
    });
    await page.keyboard.type("246810");
    await log(page, "Signed in");
    await button(page, "Send a new code").click();
    await log(page, "Another code");
    await page.getByRole("button", { name: /Next code in/ }).waitFor();
    await button(page, "Send a new code").waitFor();
  },
  async "the rules of a password tick off"({ page, open }) {
    await start(page, open);
    const field = page.getByLabel("New password", { exact: true });
    const rules = (state) => page.locator(`.jsy-rules [data-jsy-rule="${state}"]`).count();
    // What stands below must not move, neither with the name nor with the password.
    const height = () => page.locator("jsy-new-password").evaluate((node) => node.offsetHeight);
    const empty = await height();
    await page.locator("#who").pressSequentially("Ines Roy");
    assert.equal(await height(), empty, "The name brings another line");
    await field.pressSequentially("InesRoy");
    await is(async () => rules("open"), 0, "A rule complains while someone types");
    await page.keyboard.press("Tab");
    await until(page, () => document.querySelectorAll('[data-jsy-rule="open"]').length === 2);
    assert.equal(await height(), empty, "A rule takes more room than before");
    await field.fill("badminton on sundays");
    await until(page, () => document.querySelectorAll('[data-jsy-rule="met"]').length === 3);
    await page.getByText("The password meets every rule").waitFor({ state: "attached" });
    await button(page, "Show password").click();
    await is(async () => field.getAttribute("type"), "text");
  },

  async "the bell counts, marks as read and takes it back"({ page, open }) {
    await start(page, open);
    const bell = page.locator(".jsy-bell");
    await is(async () => bell.getAttribute("aria-label"), "Notifications, 2 unread");
    await bell.click();
    const panel = page.locator(".jsy-inbox:popover-open");
    await panel.waitFor();
    await button(panel, "Mark all as read").click();
    await until(page, () => /none/.test(document.querySelector(".jsy-bell").ariaLabel));
    await button(panel, "Undo").click();
    await until(page, () => /2 unread/.test(document.querySelector(".jsy-bell").ariaLabel));
    await page.keyboard.press("Escape");
    await focusIn(page, ".jsy-bell");
    await page.locator("#arrive").click();
    await until(page, () => /3 unread/.test(document.querySelector(".jsy-bell").ariaLabel));
    await page.locator("jsy-bell output", { hasText: "New: The tide turns" }).waitFor({
      state: "attached",
    });
  },
  async "an entry that was read stays in the list of unread ones"({ page, open }) {
    await start(page, open);
    const inbox = page.getByRole("region", { name: "Notifications" });
    await inbox.getByRole("radio", { name: "Unread" }).check({ force: true });
    await is(async () => inbox.getByRole("listitem").count(), 2);
    await button(inbox, "Restore").click();
    await log(page, "Restored gone");
    await is(async () => inbox.getByRole("listitem").count(), 2);
    await is(async () => inbox.locator("[data-jsy-unread]").count(), 1);
    await inbox.getByRole("radio", { name: "All" }).check({ force: true });
    await is(async () => inbox.getByRole("listitem").count(), 3);
    await inbox.getByRole("link", { name: "Tomas replied" }).click();
    await page.getByRole("heading", { name: "Far" }).waitFor();
  },

  async "a comment is text and waits for approval"({ page, open }) {
    await start(page, open);
    const words = comment(page, "oona").locator(".jsy-comment__text");
    await is(async () => words.textContent(), "<b>Two</b> lamps\nand one pier");
    await is(async () => words.locator("b").count(), 0);
    const field = page.getByLabel("Write a comment");
    await field.fill("a".repeat(61));
    await page.getByText("1 character too many").first().waitFor();
    await field.fill("The pier is <i>open</i>");
    await page.getByText("23 of 60").waitFor();
    await page.keyboard.press("Control+Enter");
    await page.getByText("Waiting for approval. Only you can see it.").waitFor();
    await is(async () => field.inputValue(), "");
    const first = page.locator(".jsy-comment__text").first();
    await is(async () => first.textContent(), "The pier is <i>open</i>");
  },
  async "a draft survives a failed send and a new visit"({ page, open }) {
    await start(page, open);
    const field = page.getByLabel("Write a comment");
    await field.fill("fail please");
    await page.keyboard.press("Control+Enter");
    await page.getByRole("alert").getByText("You wrote a lot today.").waitFor();
    await is(async () => field.inputValue(), "fail please");
    await field.fill("half a thought");
    await page.getByText(/Draft saved/).waitFor();
    await open("/people");
    await until(
      page,
      () => document.querySelector(".jsy-composer__text").value === "half a thought",
    );
    await field.focus();
    await page.keyboard.press("Control+Enter");
    await page.getByText("Waiting for approval.").waitFor();
    await open("/people");
    await is(async () => field.inputValue(), "");
  },
  async "a reply with the keyboard ends where it began"({ page, open }) {
    await start(page, open);
    const reply = comment(page, "oona").getByRole("button", { name: "Reply" });
    await reply.focus();
    await page.keyboard.press("Enter");
    await until(page, () => document.activeElement?.ariaLabel === "Reply to Oona Kask");
    await page.keyboard.press("Escape");
    await until(page, () => document.activeElement?.textContent.trim() === "Reply");
    await page.keyboard.press("Enter");
    await until(page, () => document.activeElement?.ariaLabel === "Reply to Oona Kask");
    await page.keyboard.type("Me too");
    await page.keyboard.press("Control+Enter");
    await page.getByText("2 replies").waitFor();
    await until(page, () => document.activeElement?.textContent.trim() === "Reply");
    await page.locator(".jsy-comment__replies").getByText("Me too").waitFor();
  },
  async "an own comment can be changed and deleted"({ page, open }) {
    await start(page, open);
    await choose(page, "mine", "Edit");
    const field = page.getByLabel("Edit your comment");
    await is(async () => field.inputValue(), "My first words");
    await field.fill("My second words");
    await button(comment(page, "mine"), "Save").click();
    await comment(page, "mine").getByText("Edited", { exact: true }).waitFor();
    await focusIn(page, "#comment-mine .jsy-comment__more");
    await choose(page, "mine", "Delete");
    await comment(page, "mine").waitFor({ state: "detached" });
    await focusIn(page, ".jsy-comments");
    await button(page, "Undo").click();
    await comment(page, "mine").waitFor();
  },
  async "a comment can be hidden, shown and reported"({ page, open }) {
    await start(page, open);
    await choose(page, "oona", "Hide for me");
    const show = button(comment(page, "oona"), "Show it");
    await show.waitFor();
    await until(page, () => document.activeElement?.textContent.trim() === "Show it");
    await page.keyboard.press("Enter");
    await focusIn(page, "#comment-oona .jsy-comment__more");
    await choose(page, "oona", "Report");
    const dialog = page.getByRole("dialog", { name: "Report this comment" });
    await dialog.getByLabel("It is advertising").check();
    await button(dialog, "Send the report").click();
    await log(page, "Reported oona as spam");
    await dialog.waitFor({ state: "hidden" });
  },
  async "one person counts once as helpful"({ page, open }) {
    await start(page, open);
    const helpful = comment(page, "oona").getByRole("button", { name: /^Helpful/ });
    await helpful.click();
    await comment(page, "oona").getByRole("button", { name: "Helpful 4", pressed: true }).waitFor();
    await helpful.click();
    await comment(page, "oona")
      .getByRole("button", { name: "Helpful 3", pressed: false })
      .waitFor();
  },
  async "older comments load after a second try and take the focus"({ page, open }) {
    await start(page, open);
    const more = button(page, "Show older comments");
    await more.click();
    await page.getByText("They did not load. Try again.").waitFor();
    await more.click();
    await comment(page, "old").waitFor();
    await focusIn(page, "#comment-old");
    await is(async () => more.count(), 0);
  },

  async "files travel, fail, go again and leave the list"({ page, open }) {
    await start(page, open);
    const area = page.locator("jsy-uploads");
    const row = (name) => area.getByRole("listitem").filter({ hasText: name });
    const state = (name, wanted) =>
      area
        .locator(`.jsy-upload[data-jsy-state="${wanted}"]`, { hasText: name })
        .waitFor({ timeout: 8000 });
    await area
      .locator("input[type=file]")
      .setInputFiles(
        files(["good.txt", 3000], ["broken.txt", 3000], ["next.txt", 100], ["huge.txt", 6000]),
      );
    await state("huge.txt", "refused");
    await state("next.txt", "waiting");
    await state("broken.txt", "failed");
    await row("broken.txt").getByText("The disk is full.").waitFor();
    await state("good.txt", "done");
    await button(area, "Try again: broken.txt").click();
    await focusIn(page, ".jsy-upload");
    await state("next.txt", "done");
    await state("broken.txt", "done");
    await area.getByText("3 of 4 uploaded").waitFor();
    await button(area, "Clear the list").click();
    await focusIn(page, "jsy-file-chooser");
    await is(async () => area.getByRole("listitem").count(), 0);
    await area.locator("input[type=file]").setInputFiles(files(["late.txt", 3000]));
    await button(area, "Cancel late.txt").click();
    await state("late.txt", "cancelled");
    await until(page, () => /Try again/.test(document.activeElement?.textContent));
  },

  async "an event shows the time of the reader and its one action"({ page, open }) {
    await start(page, open);
    const event = page.getByRole("article", { name: "Night watch" });
    await event.getByText("Friday, January 16, 2099 at 8:00 PM").waitFor();
    await event.getByText("Your time, Berlin. 4:00 AM in Tokyo.").waitFor();
    const file = page.waitForEvent("download");
    await event.getByRole("link", { name: "Add to calendar" }).click();
    assert.equal((await file).suggestedFilename(), "night-watch.ics");
    await event.getByRole("link").focus();
    // Something else on the page changes the state, so the focus stays.
    const change = (name) => page.evaluate((id) => document.getElementById(id).click(), name);
    await change("live-live");
    await until(page, () => document.activeElement?.textContent.trim() === "Watch now");
    await event.getByText("12 watch now").waitFor();
    await page.locator("jsy-live-event output", { hasText: "Live: Night watch" }).waitFor({
      state: "attached",
    });
    await is(async () => page.locator("jsy-live-label").textContent(), "Live");
    await change("live-ended");
    await until(page, () => document.activeElement?.matches("article.jsy-live"));
    await change("live-recording");
    await event.getByRole("link", { name: "Watch the recording" }).waitFor();
  },
  async "the clock alone brings an event from the countdown to live"({ page, open }) {
    await page.clock.install();
    await start(page, open);
    await page.locator("#shortly").click();
    const timer = page.getByRole("timer", { name: "Time until the start" });
    await timer.waitFor();
    await is(async () => page.locator("jsy-live-label").textContent(), "Starts soon");
    // Only the clock of the page moves on, so a slow computer has no say in this.
    await page.clock.fastForward(31_000);
    await page.getByRole("link", { name: "Watch now" }).waitFor();
    await is(async () => timer.count(), 0);
  },

  async "a card shows more under the pointer and with the keyboard"({ page, open }) {
    await start(page, open);
    const card = (name) => page.locator(`#card-${name}`);
    const shown = (name) => page.locator(`#card-${name}[data-jsy-state="shown"]`).waitFor();
    await is(async () => page.locator(".jsy-preview__clip").count(), 0, "It loaded too early");
    await card("First").hover();
    await shown("First");
    await card("Second").hover();
    await shown("Second");
    await is(async () => page.locator('[data-jsy-state="shown"].jsy-preview').count(), 1);
    await page.mouse.move(0, 0);
    await until(page, () => !document.querySelector('.jsy-preview[data-jsy-state="shown"]'));
    await card("Second").getByRole("link").focus();
    await page.keyboard.press("Shift+Tab");
    await shown("First");
    await page.keyboard.press("Escape");
    await until(page, () => !document.querySelector('.jsy-preview[data-jsy-state="shown"]'));
  },
  async "a press shows the preview, also with less movement"({ page, open }) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await start(page, open);
    const card = page.locator("#card-First");
    await card.hover();
    await page.waitForTimeout(500);
    await is(async () => card.getAttribute("data-jsy-state"), null, "It started by itself");
    const press = button(card, "Second picture of First");
    await press.tap();
    await page.locator('#card-First[data-jsy-state="shown"]').waitFor();
    await is(async () => press.getAttribute("aria-pressed"), "true");
    await press.tap();
    await until(page, () => !document.querySelector('.jsy-preview[data-jsy-state="shown"]'));
  },
};
