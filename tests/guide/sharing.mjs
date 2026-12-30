import { copying, is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const choice = (scope, name) => scope.getByRole("radio", { name, exact: true });
const address = (scope) => scope.getByRole("textbox", { name: "Link" }).inputValue();
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const pasted = (page) => page.evaluate(() => navigator.clipboard.readText());
const film = "https://example.org/watch/crossing";

export const checks = {
  "one press copies the address": copying(async ({ page, example }) => {
    const article = example("article-link");
    const copy = button(article, "Copy link");
    await is(() => article.getByRole("radio").count(), 0);
    await copy.press("Enter");
    await article.getByText("Link copied", { exact: true }).waitFor();
    await is(() => pasted(page), "https://example.org/notes/tides");
    await is(() => focused(copy), true);
  }),
  "the address follows the choice and the slider": copying(async ({ page, example }) => {
    const links = example("film-links");
    await is(() => address(links), "https://example.org/notes/railway");
    await choice(links, "Article").press("ArrowRight");
    await is(() => address(links), film);
    await choice(links, "At 01:24").check();
    await is(() => address(links), `${film}?t=84`);
    const slider = links.getByRole("slider");
    await slider.press("ArrowRight");
    await is(() => address(links), `${film}?t=85`);
    await button(links, "Copy link").click();
    await links.getByText("Link copied", { exact: true }).waitFor();
    await is(() => pasted(page), `${film}?t=85`);
    // What was copied is not the address any more.
    await slider.press("End");
    await is(() => address(links), `${film}?t=200`);
    await is(() => links.getByText("Link copied", { exact: true }).count(), 0);
    await is(() => choice(links, "At 03:20").isChecked(), true);
  }),
  "a dialog shares a link and gives the focus back": copying(async ({ page, example }) => {
    const help = example("help-link");
    const open = button(help, "Get help link");
    await open.press("Enter");
    const dialog = help.getByRole("dialog", { name: "Help link" });
    await is(() => focused(button(dialog, "Close")), true);
    await button(dialog, "Copy link").press("Enter");
    await dialog.getByText("Link copied", { exact: true }).waitFor();
    await is(() => pasted(page), "https://example.org/help/keyboard");
    await page.keyboard.press("Escape");
    await is(() => focused(open), true);
    await help.getByText("Paste the link on your other device.").waitFor();
  }),
};

export const phone = {
  "a finger chooses the moment and copies it": copying(async ({ page, example }) => {
    const links = example("film-links");
    await links.getByText("At 01:24", { exact: true }).tap();
    await is(() => address(links), `${film}?t=84`);
    await button(links, "Copy link").tap();
    await links.getByText("Link copied", { exact: true }).waitFor();
    await is(() => pasted(page), `${film}?t=84`);
  }),
};
