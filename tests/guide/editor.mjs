import assert from "node:assert/strict";
import { is } from "../runner.mjs";

export const checks = {
  async "news is written with the keys, saved and published"({ page, example }) {
    const news = example("news-editor");
    const text = news.locator("textarea");
    const published = news.getByRole("region", { name: "Published" });
    await is(() => published.getByRole("heading").innerText(), "The new breakwater");
    await text.press("ControlOrMeta+End");
    await page.keyboard.type("Bring a ");
    await page.keyboard.press("ControlOrMeta+b");
    await page.keyboard.type("coat");
    await page.keyboard.press("ControlOrMeta+s");
    await is(() => published.locator("strong").last().innerText(), "coat");
    await is(
      async () => (await news.locator(".jsy-editor__footer").innerText()).includes("Saved"),
      true,
    );
  },
  async "a refusal and a closed page lose no word of the news"({ page, example }) {
    const news = example("news-editor");
    const text = news.locator("textarea");
    await news.getByRole("button", { name: "Let the server refuse" }).click();
    await text.press("ControlOrMeta+End");
    await page.keyboard.insertText("The café is open.");
    await news.getByRole("button", { name: "Save", exact: true }).click();
    await is(() => news.getByRole("button", { name: "Try again" }).count(), 1);
    page.once("dialog", (dialog) => dialog.accept());
    await page.reload();
    await is(async () => (await text.inputValue()).endsWith("The café is open."), true);
  },
  async "a tool is taken back, and a card shows its own preview"({ page, example }) {
    const notice = example("pier-notice").locator("textarea");
    const before = await notice.inputValue();
    await notice.evaluate((it) => {
      it.focus();
      const from = it.value.indexOf("Friday");
      it.setSelectionRange(from, from + 6);
    });
    await example("pier-notice").getByRole("button", { name: "Bold", exact: true }).click();
    await is(async () => (await notice.inputValue()).includes("**Friday**"), true);
    await page.keyboard.press("ControlOrMeta+z");
    await is(() => notice.inputValue(), before);

    const card = example("postcard-writer");
    await card.getByRole("button", { name: "Preview" }).click();
    await card.getByText("One stamp").waitFor();
    await card.locator("textarea").press("ControlOrMeta+End");
    await page.keyboard.insertText(" We walked along the wall until the lamps were lit.".repeat(3));
    await card.getByText("Two stamps").waitFor();
    await card.getByRole("button", { name: "Picture" }).click();
    await is(
      async () =>
        (await card.locator("textarea").inputValue()).endsWith(
          "![The outer pier](/films/outer-pier.png)",
        ),
      true,
    );
    assert.equal(await page.getByRole("dialog").count(), 0);
  },
};
