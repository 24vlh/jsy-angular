import assert from "node:assert/strict";
import { is } from "../../runner.mjs";

/** What a person sees of some buttons: their words, both colours as painted and how far these are apart. */
const seen = (page, selector) =>
  page.evaluate((place) => {
    const brush = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const paint = (color) => {
      brush.clearRect(0, 0, 1, 1);
      brush.fillStyle = color;
      brush.fillRect(0, 0, 1, 1);
      return [...brush.getImageData(0, 0, 1, 1).data];
    };
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = "GrayText";
    const pale = paint(getComputedStyle(probe).color).join();
    probe.remove();
    const light = (color) => {
      const [red, green, blue] = color.map((part) =>
        part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    return Array.from(document.querySelectorAll(place), (node) => {
      const style = getComputedStyle(node);
      const [field, words] = [paint(style.backgroundColor), paint(style.color)];
      const [low, high] = [light(field), light(words)].sort((a, b) => a - b);
      return {
        name: node.textContent.trim(),
        field: field.join(),
        words: words.join(),
        apart: (high + 0.05) / (low + 0.05),
        // The colour that the person's own theme has for what cannot be used now.
        pale: node.matches(":disabled, [aria-disabled=true]") && words.join() === pale,
        light: light(field),
        grey: Math.max(...field.slice(0, 3)) - Math.min(...field.slice(0, 3)) < 12,
      };
    });
  }, selector);
const main = "[data-main] .jsy-button--primary, #own .jsy-button";
const beside =
  "#outside .jsy-button, #beside > .jsy-button, #beside > span > .jsy-button, #beside > a";
/** The controls of the library whose main button is on the page. */
const drawn = (page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll(".jsy-button--primary"), (node) => {
      for (let at = node; at; at = at.parentElement)
        if (/^jsy-/.test(at.localName)) return at.localName;
      return node.closest(".jsy-composer") ? "composer" : "page";
    }),
  );

export const checks = {
  async "a neutral main button keeps its colour in every section and changes nothing beside it"({
    page,
    open,
  }) {
    await open("/buttons");
    // Only a main button has a colour to choose.
    assert.equal(await page.locator(".jsy-button--neutral:not(.jsy-button--primary)").count(), 0);
    for (const [look, forced] of [["light"], ["dark"], ["contrast"], ["light", "active"]]) {
      await page.emulateMedia({ forcedColors: forced ?? "none", reducedMotion: "reduce" });
      await page.locator(`#${look}`).click();
      await page.locator(`[data-jsy-appearance=${look}] > #outside`).waitFor();
      const before = await seen(page, beside);
      assert.equal(before.length, 7);
      // High contrast takes the place of every colour. Everywhere else the section has its own.
      if (!forced && look !== "contrast")
        for (const button of await seen(page, "#main"))
          assert.equal(button.grey, false, "The section has no colour of its own");
      await page.locator("#turn").click();
      await is(() => page.locator("[data-main] .jsy-button--neutral").count(), 6);
      // Without a pointer or a press on any of them.
      await page.mouse.move(1, 1);
      const buttons = await seen(page, main);
      assert.equal(buttons.length, 7);
      for (const button of buttons) {
        // With forced colours the person's theme decides how pale a button is that cannot be used.
        assert.ok(
          button.apart >= 4.5 || (forced && button.pale),
          `${look}: ${JSON.stringify(button)}`,
        );
        if (!forced) assert.ok(button.grey, `${look}: ${JSON.stringify(button)}`);
      }
      const [gallery, link, , , , send, alone] = buttons;
      if (!forced)
        for (const button of [gallery, link, send, alone])
          assert.ok(look === "light" ? button.light < 0.03 : button.light > 0.8, button.name);
      assert.deepEqual(await seen(page, beside), before);
      await page.locator("#turn").click();
      await is(() => page.locator("[data-main] .jsy-button--neutral").count(), 0);
    }
  },
  async "what lies behind a second button is chosen for a place and for one of them"({
    page,
    open,
  }) {
    await open("/buttons");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const buttons = "#ground > .jsy-button";
    // How much of what lies below comes through.
    const shares = {
      solid: [1, 1, "jsy-buttons-solid"],
      glass: [0.6, 0.95, "jsy-buttons-glass"],
      soft: [0.01, 0.3, "jsy-buttons-soft"],
      line: [0, 0, "jsy-buttons-line"],
    };
    const names = Object.values(shares).map(([, , name]) => name);
    for (const look of ["light", "dark"]) {
      await page.locator(`#${look}`).click();
      await page.locator(`[data-jsy-appearance=${look}] > #ground`).waitFor();
      const [, , ...others] = await seen(page, buttons);
      for (const [ground, [least, most, name]] of Object.entries(shares)) {
        await page.locator(`#ground-${ground}`).click();
        const chosen = () =>
          page
            .locator("#ground")
            .evaluate((place, all) => all.filter((it) => place.classList.contains(it)), names);
        await is(async () => (await chosen()).join(), name);
        await page.mouse.move(1, 1);
        await is(() => seen(page, buttons).then(([, , ...now]) => now), others);
        const shown = () => seen(page, buttons).then(([keep, link]) => [keep.field, link.field]);
        await is(async () => new Set(await shown()).size, 1);
        await is(async () => {
          const share = Number((await shown())[0].split(",")[3]) / 255;
          return share >= least && share <= most;
        }, true);
        if (ground === "solid")
          for (const button of (await seen(page, buttons)).slice(0, 2))
            assert.ok(button.apart >= 4.5, JSON.stringify(button));
      }
      // One of them has its own, whatever the place says.
      assert.equal(others[0].field.split(",")[3], "0");
    }
  },
  async "one choice makes every main button of an application neutral, also in a confirmation"({
    page,
    open,
  }) {
    const found = new Set();
    for (const path of ["/people", "/data", "/operations", "/media", "/find", "/actions"]) {
      await open(path);
      assert.equal(await page.locator(".jsy-button--neutral").count(), 0, path);
      await open(`${path}?main=neutral`);
      if (path === "/actions") {
        await page.locator("#twice").click();
        await page.locator("dialog:modal .jsy-button--primary").waitFor();
      }
      const all = page.locator(".jsy-button--primary");
      assert.ok(await all.count(), path);
      await is(() => page.locator(".jsy-button--primary:not(.jsy-button--neutral)").count(), 0);
      for (const name of await drawn(page)) found.add(name);
    }
    assert.deepEqual([...found].sort(), [
      "composer",
      "jsy-confirm-dialog",
      "jsy-filter-bar",
      "jsy-live-event",
      "jsy-live-log",
      "jsy-passkey",
      "jsy-question",
      "jsy-reorder",
      "jsy-review",
      "jsy-sharing",
      "jsy-short-form",
      "page",
    ]);
  },
};
