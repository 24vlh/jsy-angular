import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const message = (root, text) => root.getByText(text, { exact: true }).waitFor();
const list = (root, name) => root.getByRole("list", { name, exact: true });

// Native fragment focus happens first. The guide router then positions and focuses
// the heading at its configured eight-pixel offset below the masthead.
export async function followBookmark(page, link, id) {
  await link.press("Enter");
  await page.waitForFunction((id) => {
    const heading = document.getElementById(id);
    if (!heading || document.activeElement !== heading || location.hash !== `#${id}`) return false;
    const header = document.querySelector(".masthead");
    if (!header) return true;
    const destination = Math.ceil(header.getBoundingClientRect().height) + 8;
    return Math.abs(heading.getBoundingClientRect().top - destination) <= 1;
  }, id);
}

export async function bookmarkFlow(page) {
  const journal = page.locator("sound-journal");
  const audio = journal.locator("audio");
  const places = list(journal, "Saved places");
  const recent = list(journal, "Last playback");
  const remember = journal.getByRole("checkbox");
  const passage = button(journal, "Save passage");
  const moment = button(journal, "Save moment");
  await journal.getByRole("slider", { name: "Bells · 00:00" }).waitFor();
  assert.equal(await remember.isChecked(), false);
  assert.equal(await audio.evaluate((el) => el.duration), 12);
  await page.waitForFunction(
    () => document.querySelector("sound-journal audio")?.textTracks[0]?.cues?.length === 3,
  );
  await passage.focus();
  const top = await page.evaluate(() => scrollY);
  await passage.press("Space");
  const link = places.getByRole("link", { name: "Bells at dawn" });
  await link.waitFor();
  assert.equal(await passage.getAttribute("aria-pressed"), "true");
  assert.equal(await page.evaluate(() => scrollY), top);
  await journal.locator("button[aria-pressed=true]:focus").waitFor();
  await button(journal, "Go to 00:04").click();
  await journal.getByRole("slider", { name: "Bells · 00:04" }).waitFor();
  await moment.press("Enter");
  const cue = button(places, "Bells · 00:04");
  await cue.waitFor();
  await button(journal, "Play").click();
  await page.waitForFunction(
    () => document.querySelector("sound-journal audio")?.currentTime >= 4.4,
  );
  await button(journal, "Pause").click();
  await button(journal, "Play").waitFor();
  await message(journal, "History is off.");
  assert.equal(await recent.count(), 0);
  await remember.check();
  await message(journal, "No playback yet.");
  await journal.getByRole("slider").press("Home");
  await journal.getByRole("slider", { name: "Bells · 00:00" }).waitFor();
  assert.equal(await recent.count(), 0);
  await button(journal, "Play").click();
  await page.waitForFunction(
    () => document.querySelector("sound-journal audio")?.currentTime >= 1.15,
  );
  await button(journal, "Pause").click();
  await button(journal, "Play").waitFor();
  const stopped = await audio.evaluate((el) => Math.floor(el.currentTime));
  const last = button(recent, `Bells · 00:${String(stopped).padStart(2, "0")}`);
  await last.waitFor();
  await remember.uncheck();
  await message(journal, "History paused. Existing entries kept.");
  await button(journal, "Go to 00:04").click();
  await journal.getByRole("slider", { name: "Bells · 00:04" }).waitFor();
  await last.click();
  await page.waitForFunction((t) => {
    const el = document.querySelector("sound-journal audio");
    return el.paused && !el.seeking && el.currentTime === t;
  }, stopped);
  await button(journal, "Clear history").click();
  await message(journal, "History cleared. Bookmarks kept.");
  assert.equal(await recent.count(), 0);
  assert.equal(await places.getByRole("listitem").count(), 2);
  await followBookmark(page, link, "bells-at-dawn");
  await cue.press("Enter");
  await journal.getByRole("slider", { name: "Bells · 00:04" }).waitFor();
  assert.ok(await button(journal, "Play").evaluate((el) => el === document.activeElement));
  assert.deepEqual(await audio.evaluate((el) => [el.currentTime, el.paused]), [4, true]);
  await button(places, "Remove · Bells at dawn").click();
  await link.waitFor({ state: "detached" });
  await places.locator("button:focus").waitFor();
  assert.ok(await cue.evaluate((el) => el === document.activeElement));
  await button(places, "Remove · Bells · 00:04").press("Enter");
  await message(journal, "No bookmarks yet.");
  await journal.locator("jsy-bookmarks strong:focus").waitFor();
  await catalogue(page);
  await imports(page);
}

async function catalogue(page) {
  const notes = page.locator("catalogue-check");
  const selector = notes.getByRole("combobox");
  const result = button(notes, "Return removal result");
  const remove = button(notes, "Remove · Arrival · 00:28");
  await remove.click();
  await notes.locator("button[aria-busy=true]").waitFor();
  assert.ok(await button(notes, "Remove · The crossing").isDisabled());
  await selector.selectOption("revised");
  await notes.getByText(/Recording revised\. Check/).waitFor();
  assert.equal(await button(notes, "Arrival · 00:28").count(), 0);
  await result.click();
  await message(notes, "Catalogue changed. Nothing removed.");
  assert.equal(await notes.getByRole("listitem").count(), 2);
  await selector.selectOption("offline");
  await notes
    .getByText(/Offline\. Availability unknown/)
    .first()
    .waitFor();
  assert.equal(await notes.locator("li button:not(.jsy-button--icon)").count(), 0);
  await selector.selectOption("missing");
  await notes.getByText(/The crossing · Passage removed/).waitFor();
  await button(notes, "Arrival · 00:28").click();
  await message(notes, "Transcript at 00:28 · The ferry bell sounds twice.");
  await button(notes, "Remove · The crossing").click();
  await result.click();
  await message(notes, "Bookmark removed.");
  assert.equal(await notes.getByRole("listitem").count(), 1);
}

async function imports(page) {
  const notebook = page.locator("import-places");
  const review = button(notebook, "Preview import");
  const dialog = notebook.getByRole("dialog");
  for (const action of ["cancel", "confirm"]) {
    await review.press("Enter");
    await message(dialog, "1 new · 0 already saved · 1 conflicting");
    assert.equal(await dialog.getByText("Quay crossing", { exact: true }).count(), 1);
    await message(dialog, "Chart · edition 1");
    await message(dialog, "Chart · edition 2");
    assert.equal(await notebook.locator("jsy-bookmarks li").count(), 1);
    if (action === "cancel") await page.keyboard.press("Escape");
    else await button(dialog, "Add new bookmarks").click();
    await dialog.waitFor({ state: "hidden" });
    await notebook.locator("jsy-review button:focus").waitFor();
  }
  await message(notebook, "New bookmarks added. Previous entries kept.");
  await button(notebook, "Chart · edition 1").click();
  await message(notebook, "First edition · The ferry leaves from the east pier.");
  await review.click();
  await message(dialog, "0 new · 1 already saved · 1 conflicting");
  assert.ok(await button(dialog, "Add new bookmarks").isDisabled());
  await button(dialog, "Cancel").click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await notebook.getByRole("listitem").count(), 2);
  await button(notebook, "Quay crossing").click();
  await message(notebook, "Crossing · The footbridge connects the landing stage to the market.");
}

export async function bookmarkEvents(page) {
  const journal = page.locator("sound-journal");
  await journal.evaluate((el) => {
    const host = window.ng.getComponent(el);
    const store = host.book;
    window.saves = [];
    window.original = store.save.bind(store);
    store.save = (request) => window.saves.push(request);
    store.remember = () => {};
  });
  const remember = journal.getByRole("checkbox");
  await remember.click();
  await journal.locator('input[type="checkbox"]:not(:checked)').waitFor();
  await button(journal, "Save passage").press("Space");
  const snapshot = await journal.evaluate((el) => {
    const store = window.ng.getComponent(el).book;
    const change = window.saves[0];
    store.collection.update((list) => ({ ...list, profileId: "different" }));
    window.ng.applyChanges(window.ng.getComponent(el));
    window.original(change);
    return [
      change.item.id,
      change.profileId,
      change.revision,
      change.saved,
      store.collection().items.length,
    ];
  });
  assert.deepEqual(snapshot, ["dawn", "guest", 0, true, 0]);
  assert.equal(await button(journal, "Save passage").getAttribute("aria-pressed"), "false");
  await button(journal, "Save passage").press("Space");
  await journal.evaluate(() => window.original(window.saves[1]));
  await list(journal, "Saved places").waitFor();
  await button(journal, "Remove · Bells at dawn").press("Space");
  const other = button(journal, "Go to 00:04");
  await other.focus();
  await journal.evaluate(() => window.original(window.saves[2]));
  await message(journal, "No bookmarks yet.");
  assert.ok(await other.evaluate((el) => el === document.activeElement));
}

export async function touchBookmarks(page) {
  const journal = page.locator("sound-journal");
  await button(journal, "Save passage").tap();
  await button(journal, "Go to 00:04").tap();
  await journal.getByRole("slider", { name: "Bells · 00:04" }).waitFor();
  await button(journal, "Save moment").tap();
  const places = list(journal, "Saved places");
  await button(places, "Bells · 00:04").tap();
  await button(places, "Remove · Bells at dawn").tap();
  await places.getByRole("link").waitFor({ state: "detached" });
  await button(page.locator("import-places"), "Preview import").tap();
  const dialog = page.locator("import-places").getByRole("dialog");
  await button(dialog, "Cancel").tap();
  await dialog.waitFor({ state: "hidden" });
}
