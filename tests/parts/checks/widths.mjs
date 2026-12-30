// The width of a list beside its details on /widths: with the pointer, a finger and the keys.
import assert from "node:assert/strict";
import { endUnheard, fingers, is, letGoOutside } from "../../runner.mjs";

const until = (page, check, argument) => page.waitForFunction(check, argument);
const line = (page, name) => page.locator(`${name} > .jsy-panel-layout > div > [role="separator"]`);
const now = (locator) => locator.getAttribute("aria-valuenow");
const hasFocus = (locator) => locator.evaluate((node) => node === document.activeElement);
const kept = (page) => page.evaluate(() => localStorage.getItem("parts-boats"));

/** The share that the list really has on the page, in whole percent. */
const seen = (page, name) =>
  page.locator(name).evaluate((node) => {
    const panes = node.querySelector(".jsy-panel-layout__panes");
    const width = (one) => one.getBoundingClientRect().width;
    return Math.round((width(panes.firstElementChild) * 100) / width(panes));
  });

async function start({ page, open }, width = 1600) {
  await page.setViewportSize({ width, height: 900 });
  await open("/widths");
  await line(page, ".outer").waitFor();
  await line(page, ".inner").waitFor();
}

/** Take the line in the middle and carry it. The button stays down. */
async function carry(page, locator, way) {
  const box = await locator.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + Math.min(box.height, 60) / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + way, y, { steps: 6 });
}

/** Where a hand presses this part. */
async function middle(locator) {
  const box = await locator.boundingBox();
  return [box.x + box.width / 2, box.y + Math.min(box.height, 60) / 2];
}

const under = (page, place) =>
  page.evaluate(
    ([x, y]) =>
      Boolean(
        document
          .elementFromPoint(x, y)
          .closest(".outer > .jsy-panel-layout > div > [role='separator']"),
      ),
    place,
  );

/** Notes every click that the page gets. */
const heard = (page) =>
  page.evaluate(() => {
    window.heard = [];
    addEventListener("click", ({ target }) => {
      window.heard.push(target.id || target.getAttribute("role") || target.localName);
    });
  });

export const checks = {
  async "a drag gives the list its share, stops at both limits and is still there after a reload"(
    tools,
  ) {
    const { page } = tools;
    await start(tools);
    const outer = line(page, ".outer");
    const room = (await page.locator(".outer .jsy-panel-layout__panes").first().boundingBox())
      .width;
    await is(() => now(outer), "30");
    await is(() => seen(page, ".outer"), 30);
    await carry(page, outer, room / 10);
    await is(() => now(outer), "40");
    await is(() => seen(page, ".outer"), 40);
    // Nothing is decided before the button comes up.
    await is(() => page.locator("output").first().textContent(), "usual after 0");
    await is(() => kept(page), null);
    await page.mouse.up();
    await page.locator("output", { hasText: "40 after 1" }).waitFor();
    await is(() => kept(page), "40");
    await carry(page, outer, room);
    await is(() => seen(page, ".outer"), 60);
    await letGoOutside(page);
    await carry(page, outer, -room);
    await is(() => seen(page, ".outer"), 20);
    await letGoOutside(page);
    await is(() => kept(page), "20");
    await page.reload();
    await is(() => now(outer), "20");
    await is(() => seen(page, ".outer"), 20);
  },

  async "a drag whose end nobody heard keeps its width and lets the line go"(tools) {
    const { page } = tools;
    await start(tools);
    const outer = line(page, ".outer");
    await carry(page, outer, 160);
    await is(() => now(outer), "40");
    await endUnheard(page, 0, 300);
    await page.locator("output", { hasText: "40 after 1" }).waitFor();
    await page.mouse.move(300, 300, { steps: 3 });
    await is(() => now(outer), "40");
    // A press that never moved chooses nothing.
    await page.mouse.up();
    await carry(page, outer, 0);
    await endUnheard(page, 0, 300);
    await page.mouse.move(300, 300, { steps: 3 });
    await page.mouse.up();
    await is(() => now(outer), "40");
    await is(() => page.locator("output").first().textContent(), "40 after 1");
  },

  async "a finger moves the line too"(tools) {
    const { page } = tools;
    await start(tools);
    const outer = line(page, ".outer");
    const box = await outer.boundingBox();
    const room = (await page.locator(".outer .jsy-panel-layout__panes").first().boundingBox())
      .width;
    const touch = await fingers(page);
    const y = box.y + Math.min(box.height, 60) / 2;
    const x = box.x + box.width / 2;
    await touch("touchStart", { x, y });
    for (const part of [0.25, 0.5, 0.75, 1])
      await touch("touchMove", { x: x + (part * room) / 5, y });
    await is(() => now(outer), "50");
    await touch("touchEnd");
    await page.locator("output", { hasText: "50 after 1" }).waitFor();
  },

  async "Escape and a window that changes take the drag back"(tools) {
    const { page } = tools;
    await start(tools);
    const outer = line(page, ".outer");
    await carry(page, outer, 200);
    await until(
      page,
      () => document.querySelector(".outer [role=separator]").ariaValueNow !== "30",
    );
    await page.keyboard.press("Escape");
    await is(() => now(outer), "30");
    await page.mouse.move(900, 300);
    await page.mouse.up();
    await is(() => now(outer), "30");
    await carry(page, outer, 200);
    await until(
      page,
      () => document.querySelector(".outer [role=separator]").ariaValueNow !== "30",
    );
    await page.setViewportSize({ width: 1500, height: 900 });
    await is(() => now(outer), "30");
    await page.mouse.move(1000, 300);
    await page.mouse.up();
    await is(() => now(outer), "30");
    await is(() => page.locator("output").first().textContent(), "usual after 0");
    await is(() => kept(page), null);
  },

  async "the keys move the line, also from right to left, and the slider says the same"(tools) {
    const { page } = tools;
    await start(tools);
    const outer = line(page, ".outer");
    const slider = page.locator(".outer").getByRole("slider", { name: "Width of the list" });
    await outer.focus();
    for (const [key, share] of [
      ["ArrowRight", "32"],
      ["ArrowLeft", "30"],
      ["End", "60"],
      ["ArrowRight", "60"],
      ["Home", "20"],
      ["Enter", "30"],
    ]) {
      await page.keyboard.press(key);
      await is(() => now(outer), share, `${key} did not lead to ${share}`);
      await is(() => slider.inputValue(), share);
      await is(() => seen(page, ".outer"), Number(share));
    }
    await is(() => kept(page), null);
    await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    await page.keyboard.press("ArrowLeft");
    await is(() => now(outer), "32");
    await carry(page, outer, -200);
    await page.mouse.up();
    await is(async () => Number(await now(outer)) > 32, true, "A drag to the left made it smaller");
    await page.keyboard.press("Enter");
    await is(() => now(outer), "30");
    // The slider goes one step at a time, for somebody who needs an exact share.
    await slider.focus();
    await page.keyboard.press("ArrowUp");
    await is(() => now(outer), "31");
    await is(() => kept(page), "31");
    await page.locator(".outer").getByText("31%", { exact: true }).waitFor();
    await page.locator(".outer").getByRole("button", { name: "Usual width" }).click();
    await is(() => now(outer), "30");
    await is(() => kept(page), null);
  },

  async "one press goes to the next width and two go back to the usual one"(tools) {
    const { page } = tools;
    await start(tools);
    const outer = line(page, ".outer");
    const press = async (count) => {
      const box = await outer.boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + 30, { clickCount: count });
    };
    for (const share of ["45", "60", "20", "30"]) {
      await press(1);
      await is(() => now(outer), share);
    }
    await page.keyboard.press("End");
    await is(() => now(outer), "60");
    const box = await outer.boundingBox();
    await page.mouse.dblclick(box.x + box.width / 2, box.y + 30);
    await is(() => now(outer), "30");
  },

  async "a second press goes back although the line has left the pointer, and nothing else is pressed"(
    tools,
  ) {
    const { page } = tools;
    await start(tools);
    const outer = line(page, ".outer");
    await heard(page);
    await outer.focus();
    await page.keyboard.press("End");
    await is(() => now(outer), "60");
    const place = await middle(outer);
    await page.mouse.click(...place);
    await is(() => now(outer), "20");
    assert.equal(await under(page, place), false, "The line is still below the pointer");
    // click({ clickCount: 2 }) would press twice more.
    await page.mouse.down({ clickCount: 2 });
    await page.mouse.up({ clickCount: 2 });
    await is(() => now(outer), "30");
    // Only the first press was a click for the page, no word is marked and the keys still move the line.
    assert.deepEqual(await page.evaluate(() => window.heard), ["separator"]);
    assert.equal(await page.evaluate(() => String(getSelection())), "");
    await page.keyboard.press("ArrowRight");
    await is(() => now(outer), "32");
    // The next press counts for whatever it meets.
    await page.locator("#Skua").click();
    await is(() => page.evaluate(() => window.heard.at(-1)), "Skua");
  },

  async "a press soon after belongs to another control when it is somewhere else"(tools) {
    const { page } = tools;
    await start(tools);
    const outer = line(page, ".outer");
    await heard(page);
    const [line1, gull] = [await middle(outer), await middle(page.locator("#Gull"))];
    await page.mouse.click(...line1);
    await page.mouse.click(...gull);
    await is(() => now(outer), "45");
    assert.deepEqual(await page.evaluate(() => window.heard), ["separator", "Gull"]);
    // Half a second later the same place is a new press.
    await outer.focus();
    await page.keyboard.press("End");
    await is(() => now(outer), "60");
    const place = await middle(outer);
    await page.mouse.click(...place);
    await is(() => now(outer), "20");
    await page.waitForTimeout(600);
    await page.mouse.click(...place);
    await is(() => page.evaluate(() => window.heard.length), 4);
    await is(() => now(outer), "20");
  },

  async "two touches with a finger go back to the usual width"(tools) {
    const { page } = tools;
    await start(tools);
    const outer = line(page, ".outer");
    await heard(page);
    await outer.focus();
    await page.keyboard.press("End");
    await is(() => now(outer), "60");
    const place = await middle(outer);
    await page.touchscreen.tap(...place);
    await is(() => now(outer), "20");
    await page.touchscreen.tap(place[0] + 6, place[1] - 5);
    await is(() => now(outer), "30");
    // The browser makes its clicks later, and in Chrome 123 they meet what lies there by then.
    await page.waitForTimeout(300);
    const others = await page.evaluate(() => window.heard.filter((name) => name !== "separator"));
    assert.deepEqual(others, [], "Something below the line heard of the touch");
  },

  async "each of two lists inside each other keeps its own width"(tools) {
    const { page } = tools;
    await start(tools);
    const [outer, inner] = [line(page, ".outer"), line(page, ".inner")];
    await inner.focus();
    await page.keyboard.press("End");
    await is(() => now(inner), "60");
    await is(() => seen(page, ".inner"), 60);
    await is(() => now(outer), "30");
    await is(() => seen(page, ".outer"), 30);
    await outer.focus();
    await page.keyboard.press("Home");
    await is(() => now(outer), "20");
    await is(() => now(inner), "60");
    await is(() => seen(page, ".inner"), 60);
  },

  async "a hidden list comes back with its width and the focus always has a place"(tools) {
    const { page } = tools;
    await start(tools);
    const [outer, list] = [line(page, ".outer"), page.getByRole("region", { name: "Boats" })];
    const hide = page.locator(".outer").getByRole("button", { name: "Hide list" });
    const show = page.locator(".outer").getByRole("button", { name: "Show list" });
    const detail = page.getByRole("region", { name: "Chosen boat" });
    await outer.focus();
    await page.keyboard.press("End");
    await is(() => now(outer), "60");
    const before = (await detail.boundingBox()).width;
    await hide.click();
    await list.waitFor({ state: "hidden" });
    await is(() => show.getAttribute("aria-expanded"), "false");
    await is(() => hasFocus(show), true);
    assert.ok((await detail.boundingBox()).width > 2 * before, "The details got no more room");
    await show.click();
    await list.waitFor();
    await is(() => now(outer), "60");
    await is(() => seen(page, ".outer"), 60);
    // The application hides the list while somebody stands in it.
    await page.locator("#Gull").focus();
    await page.evaluate(() => document.querySelector("#alone").click());
    await is(() => hasFocus(show), true);
    await show.click();
    // A line that is not back yet takes no focus.
    await outer.waitFor();
    await outer.focus();
    await is(() => hasFocus(outer), true);
    await page.setViewportSize({ width: 600, height: 900 });
    await outer.waitFor({ state: "hidden" });
    await is(() => hasFocus(page.locator("#Tern")), true);
    // Whoever stands in the details stays there.
    await page.setViewportSize({ width: 1600, height: 900 });
    await outer.waitFor();
    await page.locator("#trip").focus();
    await page.setViewportSize({ width: 600, height: 900 });
    await outer.waitFor({ state: "hidden" });
    await is(() => hasFocus(page.locator("#trip")), true);
  },

  async "the list of findings can be wider, narrower or away"(tools) {
    const { page } = tools;
    await start(tools);
    const part = page.locator("#seals");
    const divider = part.getByRole("separator", { name: "Width of the list" });
    const list = part.locator(".jsy-panel-layout__list");
    await divider.focus();
    await page.keyboard.press("End");
    await is(() => now(divider), "54");
    await page.keyboard.press("Home");
    await is(() => now(divider), "28");
    await is(() => page.evaluate(() => localStorage.getItem("parts-seals")), "28");
    await part.getByRole("button", { name: "Hide list" }).click();
    await list.waitFor({ state: "hidden" });
    await part.getByRole("button", { name: "Next" }).click();
    await part.getByText("Seal two was checked").waitFor();
    await part.getByRole("button", { name: "Show list" }).click();
    await list.waitFor();
    await is(() => now(divider), "28");
    await is(() => list.locator("[aria-current=true]").count(), 1);
    await is(() => list.locator("[aria-current=true]").textContent(), "Seal twoIntact");
  },
};
