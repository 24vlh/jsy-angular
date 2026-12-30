import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const list = (scope, name) => scope.getByRole("list", { name, exact: true });
const message = (scope, text) => scope.getByText(text, { exact: true }).waitFor();
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const sound = (scope) =>
  scope.locator("audio").evaluate((audio) => [Math.floor(audio.currentTime), audio.paused]);

export const checks = {
  async "a saved article is a link until it is removed"({ page, example }) {
    const article = example("save-article");
    const save = button(article, "Save article");
    const link = article.getByRole("link", { name: "The lantern maker" });
    await save.press("Space");
    await link.waitFor();
    await is(() => save.getAttribute("aria-pressed"), "true");
    await save.press("Space");
    await is(() => link.count(), 0);
    await save.press("Enter");
    await link.press("Enter");
    await is(() => focused(article.getByRole("heading", { name: "The lantern maker" })), true);
    await is(async () => new URL(page.url()).hash, "#lanterns");
    await button(article, "Remove · The lantern maker").press("Enter");
    await message(article, "Nothing saved yet");
    await is(() => focused(article.getByText("Reading list", { exact: true })), true);
  },
  async "a late answer cannot remove a revised recording"({ example }) {
    const notes = example("catalogue-check");
    const catalogue = notes.getByRole("combobox");
    await button(notes, "Remove · Arrival · 00:28").click();
    await is(() => button(notes, "Remove · The crossing").getAttribute("aria-disabled"), "true");
    await catalogue.selectOption("revised");
    await notes.getByText(/Recording revised\. Check/).waitFor();
    await button(notes, "Return removal result").click();
    await message(notes, "Catalogue changed. Nothing removed.");
    await is(() => notes.getByRole("listitem").count(), 2);
    await catalogue.selectOption("missing");
    await notes.getByText(/The crossing · Passage removed/).waitFor();
    await button(notes, "Arrival · 00:28").click();
    await message(notes, "Transcript at 00:28 · The ferry bell sounds twice.");
    await button(notes, "Remove · The crossing").click();
    await button(notes, "Return removal result").click();
    await message(notes, "Bookmark removed.");
    await is(() => notes.getByRole("listitem").count(), 1);
  },
  async "a saved moment plays from its second and the history is apart"({ example }) {
    const journal = example("sound-journal");
    const places = list(journal, "Saved places");
    const history = list(journal, "Last playback");
    await button(journal, "Save passage").press("Space");
    await button(journal, "Go to 00:04").click();
    await journal.getByRole("slider", { name: "Bells · 00:04" }).waitFor();
    await button(journal, "Save moment").press("Enter");
    await button(places, "Bells · 00:04").waitFor();

    const remember = journal.getByRole("checkbox", { name: "Remember where I stopped" });
    await is(() => remember.isChecked(), false);
    await remember.check();
    await message(journal, "Nothing played yet");
    // Firefox stops with an error when the computer has no loudspeaker. A silent sound plays anywhere.
    await journal.locator("audio").evaluate((audio) => {
      audio.muted = true;
    });
    await button(journal, "Play").click();
    await history.getByRole("button", { name: /^Bells · 00:0[5-9]$/ }).waitFor();
    await button(journal, "Pause").click();
    await button(journal, "Clear the history").click();
    await message(journal, "History cleared. Bookmarks kept.");
    await is(() => history.count(), 0);
    await is(() => places.getByRole("listitem").count(), 2);

    await button(places, "Bells · 00:04").press("Enter");
    await is(() => sound(journal), [4, true]);
    await is(() => focused(button(journal, "Play")), true);
    await button(places, "Remove · Bells at dawn").click();
    await is(() => places.getByRole("listitem").count(), 1);
    await is(() => focused(button(places, "Bells · 00:04")), true);
  },
  async "an import shows both editions and adds only the new place"({ page, example }) {
    const notebook = example("import-places");
    const dialog = notebook.getByRole("dialog");
    const saved = notebook.locator("jsy-bookmarks").getByRole("listitem");
    const preview = button(notebook, "Preview import");
    await preview.press("Enter");
    await message(dialog, "1 new · 0 already saved · 1 conflicting");
    await message(dialog, "Chart · edition 1");
    await message(dialog, "Chart · edition 2");
    await page.keyboard.press("Escape");
    await is(() => focused(preview), true);
    await is(() => saved.count(), 1);
    await preview.click();
    await button(dialog, "Add new bookmarks").click();
    await message(notebook, "New bookmarks added. Previous entries kept.");
    await is(() => saved.count(), 2);
    await button(notebook, "Chart · edition 1").click();
    await message(notebook, "First edition · The ferry leaves from the east pier.");
  },
};

export const phone = {
  async "a finger saves, opens and removes a place"({ example }) {
    const journal = example("sound-journal");
    const places = list(journal, "Saved places");
    await button(journal, "Save passage").tap();
    await places.getByRole("link", { name: "Bells at dawn" }).waitFor();
    await button(journal, "Go to 00:04").tap();
    await journal.getByRole("slider", { name: "Bells · 00:04" }).waitFor();
    await button(journal, "Save moment").tap();
    await button(places, "Bells · 00:04").tap();
    await is(() => sound(journal), [4, true]);
    await button(places, "Remove · Bells at dawn").tap();
    await is(() => places.getByRole("link").count(), 0);
  },
};
