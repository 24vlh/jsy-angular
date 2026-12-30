import { is } from "../runner.mjs";

export const checks = {
  async "words that are too long are kept and marked"({ page, example }) {
    const book = example("visitor-note");
    await book.getByLabel("Write into the visitors’ book").fill("a".repeat(82));
    await book.getByText("2 characters too many").first().waitFor();
    await book.getByLabel("Write into the visitors’ book").fill("The lamp is out again.");
    await page.keyboard.press("Control+Enter");
    await book.getByRole("paragraph").filter({ hasText: "The lamp is out again." }).waitFor();
  },
  async "a comment that got lost waits as a draft"({ page, example }) {
    const talk = example("article-comments");
    const field = talk.getByLabel("Write a comment");
    await talk.getByLabel("What happens to the next comment").selectOption("lost");
    await field.fill("Is the pier open in winter?");
    await talk.getByRole("button", { name: "Comment", exact: true }).click();
    await talk.getByRole("alert").getByText("The server did not answer.").waitFor();
    await page.reload();
    await page.waitForFunction(
      () =>
        document.querySelector("article-comments textarea")?.value ===
        "Is the pier open in winter?",
    );
    await field.focus();
    await page.keyboard.press("Control+Enter");
    await talk.getByText("Is the pier open in winter?").waitFor();
  },
  async "a deleted comment comes back with Undo"({ page, example }) {
    const talk = example("article-comments");
    const own = talk.getByRole("article", { name: "Sami Aho" });
    await own.getByRole("button", { name: /^More for/ }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await own.waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Undo" }).click();
    await own.waitFor();
  },
};

export const phone = {
  async "a reply works with a finger"({ page, example }) {
    const talk = example("article-comments");
    const first = talk.getByRole("article", { name: "Oona Kask" });
    await first.getByRole("button", { name: "Reply", exact: true }).tap();
    await is(() => page.evaluate(() => document.activeElement.tagName), "TEXTAREA");
    await page.keyboard.insertText("I wondered too.");
    await first.locator("form").getByRole("button", { name: "Reply" }).tap();
    await talk.getByText("2 replies").waitFor();
  },
};
