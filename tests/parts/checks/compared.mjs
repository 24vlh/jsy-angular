import assert from "node:assert/strict";
import { cutOff, endUnheard, fingers, is } from "../../runner.mjs";

const phone = { width: 390, height: 844 };
const part = (page) => page.getByRole("group", { name: "The pier" }).first();
const line = (page) => page.getByRole("slider", { name: "Move the line between the pictures" });
const place = (page) => page.locator("#place").textContent();
const drawing = (page) => part(page).locator("svg[viewBox='0 0 800 600']");
const box = (page) => drawing(page).boundingBox();
const near = (value, wanted) => Math.abs(Number(value) - wanted) <= 1;

export const checks = {
  async "a line over two pictures follows the pointer, the keys and a finger"({ page, open }) {
    await page.setViewportSize(phone);
    await open("/compared");
    await is(() => place(page), "50");
    const { x, y, width, height } = await box(page);
    // The line stands where the pointer is, also while it is held down and leaves the picture.
    await page.mouse.move(x + width * 0.3, y + height / 2);
    await page.mouse.down();
    await is(async () => near(await place(page), 30), true);
    await page.mouse.move(x + width * 0.8, y + height + 40, { steps: 4 });
    await is(async () => near(await place(page), 80), true);
    await page.mouse.up();
    await page.mouse.move(x + width * 0.1, y + height / 2);
    await is(async () => near(await place(page), 80), true);
    // The line does not stick to a pointer whose button came up unheard.
    await page.mouse.down();
    await is(async () => near(await place(page), 10), true);
    await endUnheard(page, x + width * 0.9, y + height / 2);
    await page.mouse.move(x + width * 0.6, y + height / 2, { steps: 3 });
    await is(async () => near(await place(page), 10), true);
    await page.mouse.up();
    const drawn = () =>
      drawing(page).evaluate((it) => {
        // Firefox measures no box for something that only cuts.
        const { x, width } = it.querySelector("clipPath rect");
        return [Math.round(x.baseVal.value), Math.round(x.baseVal.value + width.baseVal.value)];
      });
    await is(async () => near((await drawn())[0] / 8, Number(await place(page))), true);
    assert.equal((await drawn())[1], 800);

    await line(page).focus();
    await page.keyboard.press("Home");
    await is(() => place(page), "0");
    await page.keyboard.press("ArrowRight");
    await is(() => place(page), "1");
    await is(() => line(page).getAttribute("aria-valuetext"), "1 percent Before");

    const touch = await fingers(page);
    const send = (type, ...points) =>
      touch(type, ...points.map(([across, down]) => ({ x: x + width * across, y: y + down })));
    await send("touchStart", [0.2, 80]);
    for (const across of [0.3, 0.45, 0.6]) await send("touchMove", [across, 84]);
    await send("touchEnd");
    await is(async () => near(await place(page), 60), true);
    await is(() => page.evaluate(() => scrollY), 0);
    // A finger that moves up scrolls the page and leaves the line.
    await send("touchStart", [0.4, 160]);
    for (const down of [130, 90, 40, 0]) await send("touchMove", [0.41, down]);
    await send("touchEnd");
    await is(() => page.evaluate(() => scrollY > 40), true);
    await is(async () => near(await place(page), 60), true);
  },
  async "both pictures show the same detail in the same size in every form"({ page, open }) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open("/compared");
    const ways = page.getByRole("radiogroup", { name: "How to compare" });
    const over = await drawing(page)
      .locator("image")
      .evaluateAll((all) => all.map((it) => it.getBoundingClientRect().toJSON()));
    assert.deepEqual(over[0], over[1]);
    await ways.getByRole("radio", { name: "Beside each other" }).check();
    const sizes = () =>
      part(page)
        .locator("img:visible")
        .evaluateAll((all) =>
          all.map((it) => {
            const { width, height, top } = it.getBoundingClientRect();
            return [width, height, top].map(Math.round).join();
          }),
        );
    await is(async () => new Set(await sizes()).size, 1);
    assert.equal((await sizes()).length, 2);
    await part(page).getByRole("img", { name: "The pier in calm water" }).waitFor();
    await ways.getByRole("radio", { name: "In turn" }).check();
    await is(async () => (await sizes()).length, 1);
    const [before] = await sizes();
    await part(page).getByRole("radio", { name: "After" }).check();
    await part(page).getByRole("img", { name: "The pier after the storm" }).waitFor();
    assert.deepEqual(await sizes(), [before]);
    await is(() => part(page).getByRole("img", { name: "The pier in calm water" }).count(), 0);
  },
  async "a compared picture that fails says so and leaves the other"({ page, open }) {
    await page.setViewportSize(phone);
    await open("/compared");
    const told = part(page).getByText("The picture “After” did not load.");
    await is(() => told.count(), 0);
    await page.locator("#lose").click();
    await told.waitFor();
    await part(page).getByRole("img", { name: "Before: The pier in calm water" }).waitFor();
    await part(page).getByRole("combobox").selectOption("beside");
    await is(() => part(page).locator("[data-jsy-state=failed]").count(), 1);
    await is(() => part(page).locator("[data-jsy-state=ready]").count(), 1);
    await is(() => cutOff(page), []);
  },
  async "two pictures are compared with keys alone"({ page, open }) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open("/compared");
    // The keys start here, because the test application has a header of its own.
    await page.locator("h1").click();
    await page.keyboard.press("Tab");
    await is(() => page.evaluate(() => document.activeElement.type), "radio");
    await page.keyboard.press("Tab");
    await is(() => line(page).evaluate((it) => it === document.activeElement), true);
    await page.keyboard.press("PageUp");
    await is(() => place(page), "60");
    await page.keyboard.press("Shift+Tab");
    // Safari does not go on from the last choice to the first, so the way leads through all three.
    await page.keyboard.press("ArrowRight");
    await is(() => page.locator("#form").textContent(), "beside");
    await page.keyboard.press("ArrowRight");
    await is(() => page.locator("#form").textContent(), "turn");
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowRight");
    await part(page).getByRole("img", { name: "The pier after the storm" }).waitFor();
    // The line is where it was.
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("ArrowLeft");
    await is(() => page.locator("#form").textContent(), "beside");
    await page.keyboard.press("ArrowLeft");
    await is(() => page.locator("#form").textContent(), "over");
    await is(() => line(page).inputValue(), "60");
  },
};
