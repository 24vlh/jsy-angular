import { is, newTab } from "../runner.mjs";

const title = (part, name) => part.getByRole("heading", { name, exact: true }).waitFor();

export const checks = {
  async "a view opens in place, and its link opens it in a new tab"({ example }) {
    const editions = example("edition-notes");
    const old = editions.getByRole("link", { name: "Version 1" });
    const tab = await newTab(old);
    // The code further down on the page has the same sentence.
    await tab.locator("edition-notes").getByText("Version 1 wrote a reading").waitFor();
    await tab.close();
    await editions.getByText("Version 2 writes a reading every 15 minutes.").waitFor();
    await old.click();
    await editions.getByText("Version 1 wrote a reading every 30 minutes.").waitFor();
    await is(() => old.getAttribute("aria-current"), "page");
  },
  async "a page has an address, and the browser goes back"({ page, example }) {
    const kit = example("kit-handbook");
    await title(kit, "Gauge kit");
    await kit.getByLabel("Find a page").fill("missing");
    await is(() => kit.getByRole("navigation", { name: "Topics" }).getByRole("link").count(), 2);
    await kit.getByRole("link", { name: "Missing readings" }).click();
    await title(kit, "Missing readings");
    await is(() => new URL(page.url()).hash, "#kit-gaps");
    await kit.getByRole("link", { name: "Settings" }).click();
    await title(kit, "Settings");
    await is(() => kit.getByRole("navigation", { name: "Topics" }).count(), 0);
    await page.goBack();
    await title(kit, "Missing readings");
    await page.goBack();
    await title(kit, "Gauge kit");
  },
};

export const phone = {
  async "the pages are behind a button that Escape closes"({ page, example }) {
    const kit = example("kit-handbook");
    const browse = kit.getByRole("button", { name: "Browse the handbook" });
    await browse.tap();
    await is(() => browse.getAttribute("aria-expanded"), "true");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await is(() => browse.getAttribute("aria-expanded"), "false");
    await is(() => browse.evaluate((node) => node === document.activeElement), true);
    await browse.tap();
    await kit.getByRole("link", { name: "The first reading" }).tap();
    await title(kit, "The first reading");
    await is(() => browse.getAttribute("aria-expanded"), "false");
  },
};
