import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const link = (scope, name) => scope.getByRole("link", { name });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
/** The reader is there: the address, the focus and the view agree. */
const landed = (page, id) =>
  is(
    () =>
      page.evaluate((name) => {
        const target = document.getElementById(name);
        const { top } = target.getBoundingClientRect();
        return [location.hash, target === document.activeElement, top >= 0 && top < innerHeight];
      }, id),
    [`#${id}`, true, true],
  );
const read = (scope) => scope.getByRole("progressbar").evaluate((node) => node.value);

export const checks = {
  async "a saved place leads back and can be forgotten"({ page, example }) {
    const manual = example("print-guide");
    const save = button(manual, "Remember this place · Test copy");
    await save.press("Enter");
    await is(() => save.getAttribute("aria-pressed"), "true");
    await link(manual, "Back to the contents").last().press("Enter");
    await landed(page, "print-contents");
    const resume = link(manual, "Continue reading · Test copy");
    await resume.press("Enter");
    await landed(page, "print-proof");
    await save.click();
    await is(() => resume.count(), 0);
  },
  async "a shorter edition keeps the place for later"({ example }) {
    const pocket = example("pocket-edition");
    const resume = link(pocket, "Continue reading · Ink test");
    await resume.waitFor();
    await pocket.getByRole("checkbox").check();
    await pocket.getByText(/Ink test is only in the full edition/).waitFor();
    await is(() => resume.count(), 0);
    await is(() => pocket.getByRole("navigation").getByRole("link").count(), 1);
    await button(pocket, "Show full edition").press("Enter");
    await resume.waitFor();
    await is(() => focused(pocket.getByRole("checkbox")), true);
  },
  async "the contents follow the reader and show what is read"({ page, example }) {
    const journal = example("light-journal");
    const contents = journal.getByRole("navigation", { name: "Contents" });
    const current = (name) =>
      is(() => link(contents, name).getAttribute("aria-current"), "location");
    await link(contents, "The missing minute").press("Enter");
    await landed(page, "missing-minute");
    await current("The missing minute");
    await link(contents, "A second window").click();
    await landed(page, "second-window");
    await current("A second window");
    await page.goBack();
    await current("The missing minute");
    await journal.getByRole("checkbox", { name: "Read · The first sweep" }).press("Space");
    await is(() => read(journal), 1);
    await journal.getByText("1 of 3 read", { exact: true }).waitFor();
    await link(contents, /The first sweep\s*Read/).waitFor();
    await button(journal, "Clear read marks").click();
    await is(() => read(journal), 0);
  },
  async "a source opens beside its passage"({ page, example }) {
    const journal = example("light-journal");
    const source = button(journal, "What the watch book says about the gap");
    const panel = page.getByText(/The keeper wrote “boat at the pier”/);
    await source.press("Enter");
    await panel.waitFor();
    await page.keyboard.press("Escape");
    await is(() => panel.isVisible(), false);
    await is(() => focused(source), true);
  },
  async "a note leads back to the sentence that named it"({ page, example }) {
    const journal = example("light-journal");
    const back = link(journal, "Return to the passage");
    await link(journal, "Note 1, the arrow").press("Enter");
    await landed(page, "ledger");
    await back.press("Enter");
    await landed(page, "arrow");
    await link(journal, "Note 1, the circles").click();
    await landed(page, "ledger");
    await back.press("Enter");
    await landed(page, "circles");
  },
};

export const phone = {
  async "a finger follows the contents and a note"({ page, example }) {
    const journal = example("light-journal");
    await link(journal.getByRole("navigation"), "A second window").tap();
    await landed(page, "second-window");
    await link(journal, "Note 1, the arrow").tap();
    await landed(page, "ledger");
    await link(journal, "Return to the passage").tap();
    await landed(page, "arrow");
  },
};
