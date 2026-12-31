import assert from "node:assert/strict";
import { fingers, is, letGoOutside } from "../../runner.mjs";

const centre = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  // Near the upper edge, where the smallest move would lose the press.
  return { x: x + Math.min(width / 2, 60), y: y + Math.min(height / 2, 5) };
};

/** As the page measures it, so the words and the place belong to the same moment. */
const look = (section) =>
  section.evaluate((node) => ({
    top: Math.round(node.querySelector("[data-target]").getBoundingClientRect().top * 10) / 10,
    words: [...node.querySelectorAll(".jsy-field__error, .jsy-status")]
      .map((line) => line.textContent.trim())
      .join(" "),
  }));

const counted = async (section, target) =>
  target === "field"
    ? (await section.locator("[data-target] [role=combobox]").getAttribute("aria-expanded")) ===
      "true"
    : (await section.locator("[data-target]").getAttribute("data-hits")) === "1";

/** Presses what stands below a field that has the keyboard, and holds it as long as a person does. */
async function pressBelow(page, section, { down, up }) {
  const [, target] = (await section.getAttribute("data-case")).split(" ");
  const place = section.locator(
    target === "field" ? "[data-target] [role=combobox]" : "[data-target]",
  );
  await place.scrollIntoViewIfNeeded();
  await section
    .locator("press-field input")
    .first()
    .evaluate((field) => field.focus({ preventScroll: true }));
  const before = await look(section);
  const point = await centre(place);
  await down(point);
  await page.waitForTimeout(120);
  const during = await look(section);
  await up(point);
  await page.waitForFunction(
    ([name, words]) => {
      const now = document.querySelectorAll(
        `[data-case="${name}"] :is(.jsy-field__error, .jsy-status)`,
      );
      return [...now].map((line) => line.textContent.trim()).join(" ") !== words;
    },
    [await section.getAttribute("data-case"), before.words],
  );
  const worked = await counted(section, target);
  await page.keyboard.press("Escape");
  return { moved: during.top - before.top, early: during.words !== before.words, worked };
}

async function all(page, sections, pointer) {
  const lost = [];
  for (const section of sections) {
    const name = await section.getAttribute("data-case");
    const { moved, early, worked } = await pressBelow(page, section, pointer);
    if (moved || early || !worked)
      lost.push(`${name}: ${worked ? "counted" : "lost"}, moved ${moved} px during the press`);
  }
  assert.deepEqual(lost, [], `${lost.length} of ${sections.length} presses`);
}

const mouse = (page) => ({
  async down({ x, y }) {
    await page.mouse.move(x, y);
    await page.mouse.down();
  },
  up: () => page.mouse.up(),
});

const field = (page, name) => page.locator(`[data-case="${name}"]`);
const says = (page, name) => is(async () => (await look(field(page, name))).words.length > 0, true);

/** Leaves the first field while a press of the mouse is on that never ends for the page. */
async function endless(page) {
  // The press belongs to the mouse of this browser. Firefox gives it another number beside a screen that takes fingers.
  await page.evaluate(() => {
    addEventListener("pointermove", ({ pointerId }) => {
      window.mouseNumber = pointerId;
    });
  });
  // A page that is not drawn yet misses a move, so the mouse goes on until the page has noticed it.
  let place = 310;
  await is(async () => {
    place = place === 310 ? 320 : 310;
    await page.mouse.move(place, place);
    return page.evaluate(() => typeof window.mouseNumber);
  }, "number");
  const mouse = await page.evaluate(() => window.mouseNumber);
  await field(page, "text button")
    .locator("input")
    .evaluate((input, pointerId) => {
      input.focus();
      input.dispatchEvent(
        new PointerEvent("pointerdown", {
          pointerId,
          isPrimary: true,
          buttons: 1,
          bubbles: true,
        }),
      );
      input.blur();
    }, mouse);
  await page.waitForTimeout(200);
  assert.equal((await look(field(page, "text button"))).words, "");
  return mouse;
}

export const checks = {
  async "a press below every kind of field counts, with the mouse"({ page, open }) {
    await open("/press");
    const sections = await page.locator("[data-case]").all();
    assert.equal(sections.length, 36);
    await all(page, sections, mouse(page));
  },
  async "a press below a field counts, with a finger and with a pen"({ page, context, open }) {
    await open("/press");
    const send = await fingers(page);
    const finger = (type) => (point) => send(type, point);
    const devices = await context.newCDPSession(page);
    const pen = (type, buttons) => (point) =>
      devices.send("Input.dispatchMouseEvent", {
        ...point,
        type,
        button: "left",
        buttons,
        clickCount: 1,
        pointerType: "pen",
      });
    const some = (kinds) =>
      Promise.all(
        kinds.flatMap((kind) =>
          ["button", "link", "field"].map(async (target) => field(page, `${kind} ${target}`)),
        ),
      );
    await all(page, await some(["text", "removed"]), {
      down: finger("touchStart"),
      up: () => send("touchEnd"),
    });
    await all(page, await some(["quantity", "warned"]), {
      down: pen("mousePressed", 1),
      up: pen("mouseReleased", 0),
    });
  },
  async "the message comes after a press that ends elsewhere, also outside the window"({
    page,
    open,
  }) {
    await open("/press");
    for (const [name, end] of [
      ["text button", { x: 5, y: 5 }],
      ["group button", { x: -40, y: 300 }],
    ]) {
      const section = field(page, name);
      const target = section.locator("[data-target]");
      await target.scrollIntoViewIfNeeded();
      await section.locator("press-field input").first().focus();
      await mouse(page).down(await centre(target));
      await page.mouse.move(end.x, end.y);
      await (end.x < 0 ? letGoOutside(page) : page.mouse.up());
      await says(page, name);
      assert.equal(await counted(section, "button"), false);
    }
  },
  async "a press that never ends holds no message for ever"({ page, open }) {
    const ends = {
      "a key": () => page.keyboard.press("Tab"),
      "a mouse without a button": () => page.mouse.move(300, 300),
      "another press": () => page.mouse.click(5, 500),
      "the window loses the focus": () =>
        page.evaluate(() => window.dispatchEvent(new FocusEvent("blur"))),
      "the browser takes the pointer": (pointerId) =>
        page.evaluate(
          (pointerId) => window.dispatchEvent(new PointerEvent("pointercancel", { pointerId })),
          pointerId,
        ),
    };
    for (const end of Object.values(ends)) {
      await open("/press");
      const mouse = await endless(page);
      // Ctrl belongs to a press on a link.
      await page.keyboard.down("Control");
      await page.keyboard.up("Control");
      assert.equal((await look(field(page, "text button"))).words, "");
      await end(mouse);
      await says(page, "text button");
    }
    // Without any of them the message comes after ten seconds.
    await page.clock.install();
    await open("/press");
    await endless(page);
    await page.clock.fastForward(10_000);
    await says(page, "text button");
  },
  async "a connection that is lost during a press takes nothing away from it"({
    page,
    context,
    open,
  }) {
    await open("/press");
    const target = field(page, "text button").locator("[data-target]");
    const top = async () => (await target.boundingBox()).y;
    const before = await top();
    await mouse(page).down(await centre(target));
    await context.setOffline(true);
    await is(() => page.evaluate(() => navigator.onLine), false);
    await page.waitForTimeout(300);
    assert.equal(await top(), before);
    await page.mouse.up();
    await page.locator(".jsy-notice--warning").waitFor();
    assert.equal(await counted(field(page, "text button"), "button"), true);
    assert.ok((await top()) > before, "The message pushes the page down after the press");
    await context.setOffline(false);
  },
  async "a list that stands in the page closes after the press"({ page, context, open }) {
    // As in a browser that cannot anchor the list to its field.
    await context.addInitScript(() => {
      CSS.supports = () => false;
    });
    await open("/press");
    const section = field(page, "warned button");
    const search = field(page, "search button");
    const box = search.getByRole("combobox");
    await box.scrollIntoViewIfNeeded();
    await box.click();
    await search.getByRole("listbox").waitFor();
    assert.equal(await page.locator(":popover-open").count(), 0);
    const target = search.locator("[data-target]");
    const before = (await target.boundingBox()).y;
    await mouse(page).down(await centre(target));
    await page.waitForTimeout(120);
    assert.equal((await target.boundingBox()).y, before);
    await page.mouse.up();
    await search.getByRole("listbox").waitFor({ state: "hidden" });
    assert.equal(await counted(search, "button"), true);
    await section.waitFor();
  },
  async "a short message waits while someone holds a press"({ page, open }) {
    await open("/press");
    await page.locator("#short").focus();
    await page.keyboard.press("Enter");
    const message = page.locator(".jsy-notice", { hasText: "The pier is open" });
    await message.waitFor();
    await page.mouse.move(300, 300);
    await page.mouse.down();
    await page.waitForTimeout(900);
    assert.equal(await message.count(), 1);
    await page.mouse.up();
    await is(() => message.count(), 0);
  },
};
