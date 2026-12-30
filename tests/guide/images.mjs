import { endUnheard, fingers, is, isNot } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const link = (scope, title) => scope.getByRole("link", { name: `Enlarge ${title}` });
const viewer = (scope, name = "Pictures") => scope.getByRole("dialog", { name });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const shows = async (dialog, title) => {
  await dialog.locator("figcaption").getByText(title, { exact: true }).waitFor();
  await is(
    () => dialog.locator("section img").evaluate((node) => node.complete && node.naturalWidth > 0),
    true,
  );
};
const scrolled = (dialog) => dialog.locator("section").evaluate((node) => node.scrollLeft);

export const checks = {
  async "a map opens in full size and moves with the arrow keys"({ page, example }) {
    const map = example("route-map");
    const dialog = viewer(map);
    await link(map, "Market interchange").press("Enter");
    await shows(dialog, "Market interchange");
    await is(() => dialog.getByRole("button").count(), 2);
    await button(dialog, "Show in full size").press("Enter");
    await is(() => focused(dialog.locator("section")), true);
    const before = await scrolled(dialog);
    await page.keyboard.press("ArrowRight");
    await isNot(() => scrolled(dialog), before);
    await button(dialog, "Fit to the window").click();
    await is(() => scrolled(dialog), 0);
    await page.keyboard.press("Escape");
    await is(() => focused(link(map, "Market interchange")), true);
  },
  async "the keyboard leads through the collection and back to the picture"({ page, example }) {
    const prints = example("harbour-prints");
    const dialog = viewer(prints, "Harbour prints");
    const opener = link(prints, "Against the wind");
    await opener.press("Enter");
    await shows(dialog, "Against the wind");
    await is(() => focused(button(dialog, "Close")), true);
    await page.keyboard.press("ArrowRight");
    await shows(dialog, "Evening crossing");
    await is(() => button(dialog, "Next picture").getAttribute("aria-disabled"), "true");
    await page.keyboard.press("Home");
    await shows(dialog, "The night watch");
    await page.keyboard.press("End");
    await shows(dialog, "Evening crossing");
    await button(dialog, "Previous picture").click();
    await shows(dialog, "Against the wind");
    await page.keyboard.press("Escape");
    await is(() => focused(opener), true);
  },
  async "the mouse drags a picture in full size"({ page, example }) {
    const prints = example("harbour-prints");
    const dialog = viewer(prints, "Harbour prints");
    await link(prints, "The night watch").click();
    await shows(dialog, "The night watch");
    await button(dialog, "Show in full size").click();
    await is(() => focused(dialog.locator("section")), true);
    await shows(dialog, "The night watch");
    const before = await scrolled(dialog);
    const box = await dialog.locator("section").boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y, { steps: 4 });
    await page.mouse.up();
    await isNot(() => scrolled(dialog), before);
    // The picture does not stick to a pointer whose button came up unheard.
    const after = await scrolled(dialog);
    await page.mouse.down();
    await endUnheard(page, x, y);
    await page.mouse.move(x, y, { steps: 4 });
    await is(() => scrolled(dialog), after);
    await page.mouse.up();
    await button(dialog, "Next picture").click();
    await shows(dialog, "Against the wind");
    await is(() => scrolled(dialog), 0);
  },
  async "a damaged picture loads after another try"({ page, example }) {
    const proof = example("proof-copy");
    const dialog = viewer(proof);
    await link(proof, "Festival cover").click();
    await dialog.getByText(/could not be loaded.*coral sun/).waitFor();
    await button(dialog, "Try again").press("Enter");
    await shows(dialog, "Festival cover");
    await is(() => focused(button(dialog, "Close")), true);
    await is(() => button(dialog, "Show in full size").count(), 0);
    await page.keyboard.press("Escape");
    await is(() => focused(link(proof, "Festival cover")), true);
  },
};

export const phone = {
  async "a swipe leads to the next picture"({ page, example }) {
    const prints = example("harbour-prints");
    const dialog = viewer(prints, "Harbour prints");
    await link(prints, "The night watch").tap();
    await shows(dialog, "The night watch");
    const box = await dialog.locator("section").boundingBox();
    const touch = await fingers(page);
    const send = (type, part) =>
      touch(type, { x: box.x + box.width * part, y: box.y + box.height / 2 });
    await send("touchStart", 0.85);
    // Let the finger settle before lifting, so the next tap is not consumed by a fling.
    for (const part of [0.65, 0.45, 0.25, 0.16, 0.15, 0.15]) {
      await send("touchMove", part);
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    await touch("touchEnd");
    await shows(dialog, "Against the wind");
    // The browser may take the first tap after a swipe to stop the movement. Then a person taps again.
    await is(async () => {
      if (await dialog.isVisible()) await button(dialog, "Close").tap({ timeout: 1000 });
      return dialog.isVisible();
    }, false);
    await is(() => focused(link(prints, "The night watch")), true);
  },
};
