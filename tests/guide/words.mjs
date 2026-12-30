import { copying, is } from "../runner.mjs";

export const checks = {
  "another language changes the words and keeps the page": copying(async ({ page, example }) => {
    const tools = example("two-languages");
    await tools.getByRole("navigation", { name: "Pages" }).waitFor();
    await tools.getByText("Deutsch").click();
    const pages = tools.getByRole("navigation", { name: "Seiten" });
    await is(
      () => pages.getByRole("button", { name: "Seite 3" }).getAttribute("aria-current"),
      "page",
    );
    await pages.getByRole("button", { name: "Weiter" }).click();
    await is(
      () => pages.getByRole("button", { name: "Seite 4" }).getAttribute("aria-current"),
      "page",
    );
    await tools.getByRole("button", { name: "Adresse kopieren" }).click();
    await tools.locator("jsy-copy button").getByText("Kopiert").waitFor();
    await is(() => page.evaluate(() => navigator.clipboard.readText()), "192.0.2.14");
  }),
  async "one place has words of its own"({ example }) {
    const pages = example("newer-older");
    await pages.getByRole("button", { name: "Older" }).click();
    await is(() => pages.locator("[aria-current]").textContent(), "2");
  },
};
