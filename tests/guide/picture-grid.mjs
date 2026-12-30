import { is } from "../runner.mjs";

export const checks = {
  async "an archive keeps its choice through a search and its place through a film"({
    page,
    example,
  }) {
    const archive = example("harbour-archive");
    const pictures = archive.getByRole("list", { name: "Harbour archive" });
    await is(() => pictures.getByRole("listitem").count(), 240);
    const search = archive.getByRole("searchbox", { name: "Find pictures" });
    await search.fill("crane");
    await archive.getByRole("checkbox", { name: "Select all 60" }).click();
    const bar = archive.getByRole("region", { name: "Selected pictures" });
    await is(() => bar.locator("strong").innerText(), "60 selected");
    // The boxes say the same as the bar: every crane and nothing else.
    const ticked = () =>
      pictures.evaluate((list) => {
        const names = [...list.children]
          .filter((tile) => tile.querySelector(":checked"))
          .map((tile) => tile.querySelector(".jsy-tile__name").textContent.trim().split(" ")[0]);
        return [names.length, ...new Set(names)];
      });
    await is(ticked, [60, "Crane"]);
    await search.fill("ferry");
    await is(ticked, [0]);
    await is(() => bar.locator("small").innerText(), "60 not shown here");
    await search.fill("");
    await is(ticked, [60, "Crane"]);
    await archive.getByRole("radio", { name: "Large" }).check();

    const film = pictures.getByRole("listitem").nth(163);
    // The browser draws a tile when it comes near.
    await film.scrollIntoViewIfNeeded();
    await is(() => film.locator("time").innerText(), "0:47");
    await film.getByRole("link").click();
    await is(() => new URL(page.url()).pathname, "/video");
    await page.goBack();
    await is(() => bar.locator("strong").innerText(), "60 selected");
    await is(
      () =>
        film.evaluate((it) => {
          const { top, bottom } = it.getBoundingClientRect();
          return bottom > 0 && top < innerHeight;
        }),
      true,
    );
    // The viewer opens over the archive and gives the focus back.
    await film.getByRole("link").focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    const viewer = page.getByRole("dialog");
    await is(() => viewer.isVisible(), true);
    await page.keyboard.press("Escape");
    await is(() => viewer.count(), 0);
    await is(
      () => page.evaluate(() => document.activeElement.querySelector(".jsy-tile__name").innerText),
      "Crane at North basin",
    );
  },
};
