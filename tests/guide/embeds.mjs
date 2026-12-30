import { playsAfter, youtube } from "../films.mjs";
import { is } from "../runner.mjs";

const picture = (scope) => scope.getByRole("button", { name: /^Play Big Buck Bunny/ });
const player = (scope) => scope.getByTitle("Big Buck Bunny, player of YouTube");
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);

export const checks = {
  async "the other site hears nothing before a press, then the film plays"({ page, example }) {
    const site = await youtube(page);
    const film = example("short-film");
    const link = film.getByRole("link", { name: "Watch it on YouTube" });
    await is(() => link.getAttribute("href"), "https://www.youtube.com/watch?v=aqz-KE-bpKQ");
    await is(() => film.getByRole("checkbox").count(), 0);
    await picture(film).focus();
    await is(async () => site.asked.length, 0);
    await page.keyboard.press("Enter");
    await is(async () => site.asked.map((url) => url.pathname), ["/embed/aqz-KE-bpKQ"]);
    await is(async () => site.asked[0].searchParams.get("autoplay"), "1");
    await is(() => film.locator("figure").getAttribute("data-jsy-state"), "playing");
    await is(() => focused(player(film)), true);
  },
  async "a player that stays silent offers another try and the link"({ page, example }) {
    const site = await youtube(page, "silent");
    const film = example("short-film");
    await picture(film).press("Enter");
    const failed = film.getByRole("heading", { name: "The player did not start" });
    await failed.waitFor({ timeout: 12_000 });
    await is(() => player(film).count(), 0);
    const retry = film.getByRole("button", { name: "Try again" });
    await is(() => focused(retry), true);
    site.kind = "good";
    await retry.press("Enter");
    await is(() => focused(player(film)), true);
    await is(() => failed.count(), 0);
  },
  async "one list leads through an own film and one from YouTube"({ page, example }) {
    const site = await youtube(page);
    const evening = example("film-evening");
    const list = evening.getByRole("navigation", { name: "An evening of films" });
    await list.getByRole("link", { name: /First crest/ }).press("Enter");
    await is(() => playsAfter(evening, 3), true);

    await list.getByRole("link", { name: "Big Buck Bunny" }).press("Enter");
    await picture(evening).waitFor();
    await is(() => evening.locator("video").count(), 0);
    await is(async () => site.asked.length, 0);
    const consent = evening.getByRole("checkbox", { name: /^Always load films from YouTube/ });
    await consent.press("Space");
    await player(evening).waitFor();
    await is(async () => site.asked[0].searchParams.get("autoplay"), null);
    // Nobody pressed Play, so the focus stays on the box.
    await is(() => focused(consent), true);

    const chapter = list.getByRole("link", { name: /After two minutes/ });
    await chapter.press("Enter");
    await is(() => chapter.getAttribute("aria-current"), "time");
    const inside = evening.frameLocator("iframe").locator("#time");
    await is(() => inside.textContent(), "120 1");

    await consent.press("Space");
    await is(() => player(evening).count(), 0);
    await picture(evening).waitFor();
  },
};

export const phone = {
  async "a tap plays the film in the same place"({ page, example }) {
    const site = await youtube(page);
    const film = example("short-film");
    const frame = film.locator(".jsy-embed__frame");
    const size = () => frame.evaluate((node) => Math.round(node.getBoundingClientRect().height));
    const before = await size();
    await picture(film).tap();
    await is(() => film.locator("figure").getAttribute("data-jsy-state"), "playing");
    await is(async () => site.asked.length, 1);
    await is(size, before);
  },
};
