import { endUnheard, fingers, is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const active = (page) => page.evaluate(() => document.activeElement.textContent.trim());
const names = (scope) => scope.locator(".jsy-reorder strong").allTextContents();
const tiles = (scope) => scope.locator(".jsy-launcher strong").allTextContents();
const centre = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
};

export const checks = {
  async "a list changes with one press"({ page, example }) {
    const queue = example("export-queue");
    await button(queue, "Move Trailer up").press("Enter");
    await queue.getByText("Trailer exports first.").waitFor();
    await page.keyboard.press("End");
    await is(() => names(queue), ["Poster", "Subtitles", "Audio mix", "Trailer"]);
    const film = example("film-playlist");
    await film.getByText("Night crossing starts after 16 minutes.").waitFor();
    await button(film, "Move Night crossing up").click();
    await film.getByText("Night crossing starts after 2 minutes.").waitFor();
    await is(() => film.getByRole("button", { name: /Move Opening titles/ }).count(), 0);
  },
  async "tools are arranged, cancelled and saved"({ page, example }) {
    const access = example("quick-access");
    const arrange = button(access, "Arrange");
    const before = ["Workspace", "Readings", "Files", "Guide"];
    await is(() => tiles(access), before);
    await arrange.press("Enter");
    await is(() => focused(button(access, "Move Workspace down")), true);
    await is(() => button(access, "Save the order").isDisabled(), true);
    await button(access, "Move Files up").press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await is(() => names(access), ["Files", "Workspace", "Readings", "Guide"]);
    await page.keyboard.press("Escape");
    await is(() => active(page), "Arrange");
    await is(() => tiles(access), before);
    await arrange.click();
    await button(access, "Move Files up").press("Home");
    await button(access, "Save the order").click();
    await is(() => active(page), "Arrange");
    await is(() => tiles(access), ["Files", "Workspace", "Readings", "Guide"]);
  },
  async "a tool that goes away during a drag ends it"({ page, example }) {
    const access = example("quick-access");
    await button(access, "Arrange").click();
    const rows = access.locator(".jsy-reorder li");
    const handle = rows.nth(0).locator(".jsy-reorder__handle");
    await handle.waitFor();
    await rows
      .nth(1)
      .evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
    const from = await centre(handle);
    const to = await centre(rows.nth(2));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, to.y, { steps: 4 });
    const target = access.locator(".jsy-reorder__after");
    await target.waitFor();
    // Nobody knows where a tool was dropped when its button came up unheard. It stays.
    const order = await names(access);
    await endUnheard(page, from.x, to.y);
    await target.waitFor({ state: "detached" });
    await page.mouse.move(from.x, from.y, { steps: 4 });
    await page.mouse.up();
    await is(() => names(access), order);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, to.y, { steps: 4 });
    await target.waitFor();
    await button(access, "Refresh tools").evaluate((node) => node.click());
    await access.getByText("Files removed. Draft reset.").waitFor();
    await page.mouse.up();
    await is(() => names(access), ["Workspace", "Readings", "Guide"]);
    await is(() => button(access, "Save the order").isDisabled(), true);
  },
  async "a schedule can go back to the saved order"({ example }) {
    const show = example("show-schedule");
    const saved = ["Headlines", "Weather", "Live interview", "Music"];
    // The interview keeps its slot, so Music moves past it.
    await button(show, "Move Music up").click();
    await show.getByText("Unsaved changes").waitFor();
    await is(() => names(show), ["Headlines", "Music", "Live interview", "Weather"]);
    await button(show, "Revert").click();
    await is(() => names(show), saved);
    await button(show, "Move Headlines down").click();
    await button(show, "Save schedule").click();
    await show.getByText("Saved. Weather is first.").waitFor();
    const trip = example("trip-stops");
    await button(trip, "Reorder stops").click();
    await button(trip, "Move Ferry terminal up").click();
    await button(trip, "Save route").click();
    await is(
      () => trip.locator("ol li").allTextContents(),
      ["North basin", "Ferry terminal", "Old pier"],
    );
  },
};

export const phone = {
  async "a finger drags a tool to another place"({ page, example }) {
    const access = example("quick-access");
    await button(access, "Arrange").tap();
    const rows = access.locator(".jsy-reorder li");
    await rows
      .nth(1)
      .evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
    const send = await fingers(page);
    const from = await centre(rows.nth(2).locator(".jsy-reorder__handle"));
    const to = await centre(rows.nth(0));
    await send("touchStart", from);
    await send("touchMove", { x: from.x, y: to.y });
    await access.locator(".jsy-reorder__before").waitFor();
    await send("touchEnd");
    await is(() => names(access), ["Files", "Workspace", "Readings", "Guide"]);
    await button(access, "Save the order").tap();
    await is(() => tiles(access), ["Files", "Workspace", "Readings", "Guide"]);
  },
};
