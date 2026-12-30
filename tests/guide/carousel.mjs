import { fingers, is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const inView = (link) =>
  link.evaluate((node) => {
    const card = node.closest("li").getBoundingClientRect();
    const row = node.closest("ul").getBoundingClientRect();
    return card.left >= row.left - 2 && card.right <= row.right + 2;
  });

export const checks = {
  async "End, Home and Tab lead through the row"({ page, example }) {
    const stories = example("sky-stories");
    const row = stories.getByRole("list", { name: "Sky phenomena" });
    await row.press("End");
    await is(() => button(stories, "Show more items").getAttribute("aria-disabled"), "true");
    await is(() => inView(stories.getByRole("link").last()), true);
    await row.press("Home");
    await is(() => button(stories, "Show earlier items").getAttribute("aria-disabled"), "true");
    await page.keyboard.press("Tab");
    await is(() => focused(stories.getByRole("link", { name: /^Auroras/ })), true);
  },
  async "more films arrive at both ends and nothing jumps"({ example }) {
    const films = example("film-programme");
    const cards = films.getByRole("listitem");
    const first = films.getByRole("link", { name: "First light" });
    await is(() => cards.count(), 5);
    await button(films, "Earlier").press("Space");
    await first.focus();
    await is(() => cards.count(), 6);
    await is(() => focused(first), true);
    await is(() => inView(first), true);

    await films.getByRole("list").press("End");
    const more = button(films, "More films");
    await more.press("Space");
    // A second press while the films are on their way asks for nothing.
    await more.press("Enter");
    await is(() => cards.count(), 8);
    // The button now moves the row and keeps the focus.
    await is(() => focused(button(films, "Show more items")), true);
  },
  async "a button moves by one card where the browser goes on to the next"({ page, example }) {
    // Safari 17 does that when scrollBy ends behind the place where a card rests.
    await page.evaluate(() => {
      const { scrollBy } = Element.prototype;
      Element.prototype.scrollBy = function (way) {
        const card = this.firstElementChild.clientWidth;
        scrollBy.call(this, { ...way, left: way.left + Math.sign(way.left) * card });
      };
    });
    const films = example("film-programme");
    const inside = () =>
      films
        .getByRole("listitem")
        .evaluateAll((all) =>
          all.findIndex(
            (card) =>
              card.getBoundingClientRect().left >=
              card.parentElement.getBoundingClientRect().left - 2,
          ),
        );
    await is(inside, 0);
    for (const [name, place] of [
      ["Show more items", 1],
      ["Show more items", 2],
      ["Show earlier items", 1],
    ]) {
      await button(films, name).click();
      await is(inside, place);
    }
  },
  async "a link shows its film, also after a reload"({ page, example }) {
    const films = example("film-programme");
    await films.getByRole("link", { name: "Small hours" }).press("Enter");
    await films.getByText(/A moon rolls downhill/).waitFor();
    await is(async () => new URL(page.url()).hash, "#film-orbit");
    await page.reload();
    await films.getByText(/A moon rolls downhill/).waitFor();
    await is(() => inView(films.getByRole("link", { name: "Small hours" })), true);
  },
  async "the row starts with the chosen wallpaper and downloads it"({ page, example }) {
    const lagoon = example("studio-prints").getByRole("link", { name: /Download Lagoon/ });
    await is(() => inView(lagoon), true);
    const download = page.waitForEvent("download");
    await lagoon.click();
    await is(async () => (await download).suggestedFilename(), "lagoon.svg");
  },
};

export const phone = {
  async "a button and a swipe move the row"({ page, example }) {
    const films = example("film-programme");
    const row = films.getByRole("list");
    await films.getByText("1 of 5", { exact: true }).waitFor();
    await button(films, "Show more items").tap();
    await films.getByText("2 of 5", { exact: true }).waitFor();
    await row.evaluate((node) => node.scrollIntoView({ block: "center" }));
    const box = await row.boundingBox();
    const touch = await fingers(page);
    const send = (type, part) =>
      touch(type, { x: box.x + box.width * part, y: box.y + box.height / 2 });
    await send("touchStart", 0.9);
    for (const part of [0.7, 0.5, 0.3, 0.15]) await send("touchMove", part);
    // Rest before lifting. Chromium never finishes a fling in a hidden window on Windows.
    await page.waitForTimeout(200);
    await touch("touchEnd");
    await films.getByText("3 of 5", { exact: true }).waitFor();
  },
};
