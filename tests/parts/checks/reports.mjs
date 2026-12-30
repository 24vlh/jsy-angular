import assert from "node:assert/strict";
import { is } from "../../runner.mjs";

const until = (page, check) => page.waitForFunction(check);

/**
 * A busy browser keeps its reports about what is in view and hands them over together. Here an older
 * one that says the opposite always comes along, so only the last one is true.
 */
const twoAtOnce = () => {
  window.reports = 0;
  const Real = window.IntersectionObserver;
  window.IntersectionObserver = class extends Real {
    constructor(told, options) {
      super((entries, observer) => {
        window.reports += entries.length;
        const both = entries.flatMap((entry) => [
          {
            target: entry.target,
            isIntersecting: !entry.isIntersecting,
            intersectionRatio: entry.isIntersecting ? 0 : 1,
          },
          entry,
        ]);
        told(both, observer);
      }, options);
    }
  };
};
const reported = (page) => page.evaluate(() => window.reports > 0);

export const checks = {
  async "a message keeps its time when two reports come at once"({ page, open }) {
    await page.addInitScript(twoAtOnce);
    await open("/actions");
    const message = page.locator(".jsy-notice", { hasText: "Report deleted" });
    await page.locator("#tell").click();
    await message.waitFor();
    await message.waitFor({ state: "detached", timeout: 4000 });
    assert.equal(await reported(page), true);
  },
  async "a list loads on near its end when two reports come at once"({ page, open }) {
    await page.addInitScript(twoAtOnce);
    await page.setViewportSize({ width: 1280, height: 500 });
    await open("/rows");
    const entries = page.locator("#log > li");
    // The end is still far away, and the older report says that it is near. A real press would go there.
    await page.locator("#automatic").evaluate((button) => button.click());
    await is(() => reported(page), true);
    // More entries would need a moment to come.
    await page.waitForTimeout(500);
    assert.equal(await entries.count(), 3);
    await page.locator("#footer").scrollIntoViewIfNeeded();
    await until(page, () => document.querySelectorAll("#log > li").length > 3);
  },
  async "a preview stops outside the view when two reports come at once"({ page, open }) {
    await page.addInitScript(twoAtOnce);
    await page.setViewportSize({ width: 1280, height: 500 });
    await open("/people");
    await page.getByRole("button", { name: "Refuse all" }).click();
    const card = page.locator("#card-First");
    await card.hover();
    await page.locator('#card-First[data-jsy-state="shown"]').waitFor();
    assert.equal(await reported(page), true);
    // One of the two ends of the page is always far enough away.
    const left = await page.evaluate(() => {
      const card = document.querySelector("#card-First");
      const above = card.getBoundingClientRect().top + scrollY > innerHeight + 50;
      window.scrollTo(0, above ? 0 : document.documentElement.scrollHeight);
      const { top, bottom } = card.getBoundingClientRect();
      return bottom < 0 || top > innerHeight;
    });
    assert.equal(left, true);
    await until(page, () => !document.querySelector('#card-First[data-jsy-state="shown"]'));
  },
};
