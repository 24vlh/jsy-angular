import { is } from "../runner.mjs";

export const checks = {
  async "a page has an address and the browser goes back to it"({ page, example }) {
    const list = example("report-list");
    const title = (number) =>
      list.getByRole("heading", { name: `Reports, page ${number} of` }).waitFor();
    await title(1);
    await page.evaluate(() => {
      window.stayed = true;
    });
    await list.getByRole("link", { name: "Page 3" }).click();
    await title(3);
    await is(() => new URL(page.url()).search, "?page=3");
    await is(() => page.evaluate(() => window.stayed), true, "The page was loaded again");
    await page.goBack();
    await title(1);
    await page.goto(`${page.url().split(/[?#]/)[0]}?page=900`);
    await list.getByRole("heading", { name: /^Reports, page/ }).waitFor();
    await is(async () => (await list.getByRole("listitem").count()) > 0, true);
  },
  async "another number of rows starts at the first page"({ example }) {
    const rows = example("rows-per-page");
    await rows.getByRole("button", { name: "Page 7" }).click();
    await is(() => rows.getByRole("listitem").first().textContent(), "Buoy 31");
    await rows.getByRole("combobox").selectOption("10");
    await is(() => rows.getByRole("listitem").count(), 10);
    await is(() => rows.getByRole("listitem").first().textContent(), "Buoy 1");
  },
};
