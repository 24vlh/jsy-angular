import assert from "node:assert/strict";
import { pageFaults } from "../../page-check.mjs";
import { is } from "../../runner.mjs";

/** One row with what it says and what a screen reader gets from it. */
function row(page, title) {
  const row = page.locator(".jsy-setting").filter({ hasText: title });
  const control = row.locator("input, select");
  return {
    row,
    control,
    status: () => row.getByRole("status").textContent(),
    error: async () => (await row.getByRole("alert").allTextContents()).map((text) => text.trim()),
    waits: () => control.getAttribute("aria-busy"),
    height: async () => (await row.boundingBox()).height,
    focused: () => control.evaluate((node) => node === document.activeElement),
    description: () =>
      control.evaluate((node) =>
        (node.getAttribute("aria-describedby") ?? "")
          .split(" ")
          .filter(Boolean)
          .map((id) => document.getElementById(id)?.textContent.trim() ?? "missing")
          .join(" "),
      ),
  };
}
const sent = (page) => () => page.locator("#sent").textContent();

export const checks = {
  async "a switch shows the wish, waits and keeps what is confirmed"({ page, open }) {
    await open("/settings");
    const light = row(page, "Night light");
    const height = await light.height();
    // Anywhere in the row counts.
    await light.row.getByText("Lights the pier until sunrise.").click();
    await is(() => light.control.isChecked(), true);
    await is(light.waits, "true");
    await is(light.status, "Saving");
    await is(light.height, height);
    assert.deepEqual((await pageFaults(page)).stuck, []);
    await is(() => light.control.isEnabled(), true);
    await page.locator("#accept").click();
    await is(light.waits, null);
    await is(light.status, "");
    await is(() => light.control.isChecked(), true);
    await is(sent(page), "light=true");
  },
  async "a refused switch goes back and says why"({ page, open }) {
    await open("/settings");
    const light = row(page, "Night light");
    await light.control.focus();
    await page.keyboard.press("Space");
    await is(() => light.control.isChecked(), true);
    // A press without the pointer, so the focus stays where the person left it.
    await page.locator("#refuse").dispatchEvent("click");
    await is(() => light.control.isChecked(), false);
    await is(light.error, ["The harbour office keeps it off."]);
    await is(light.description, "Lights the pier until sunrise. The harbour office keeps it off.");
    await is(light.focused, true);
    await page.keyboard.press("Space");
    await is(light.error, []);
    await page.locator("#fail").dispatchEvent("click");
    await is(light.error, ["Not saved. The earlier value is back."]);
    await is(() => light.control.isChecked(), false);
  },
  async "a row says that no answer came, and a reading brings the news"({ page, open }) {
    await page.clock.install();
    await open("/settings");
    const light = row(page, "Night light");
    await light.control.click();
    await is(light.status, "Saving");
    await page.clock.fastForward(10_000);
    await is(light.status, "No answer yet");
    await is(() => light.control.isChecked(), true);
    await page.locator("#light").click();
    await is(light.status, "");
    await is(() => light.control.isChecked(), true);
  },
  async "a number goes out when it fits, and a wrong one stays to be corrected"({ page, open }) {
    await open("/settings");
    const boats = row(page, "Boats");
    await is(() => boats.control.inputValue(), "6");
    await boats.control.fill("20");
    await is(sent(page), "");
    await page.keyboard.press("Tab");
    await is(boats.error, ["Use 8 or less."]);
    await is(() => boats.control.inputValue(), "20");
    await is(() => boats.control.getAttribute("aria-invalid"), "true");
    await is(sent(page), "");
    await boats.control.fill("7");
    await is(boats.error, []);
    await page.keyboard.press("Enter");
    await is(sent(page), "boats=7");
    // Leaving the field afterwards sends nothing more.
    await page.keyboard.press("Tab");
    await page.locator("#accept").click();
    await is(boats.waits, null);
    await is(() => boats.control.inputValue(), "7");
    await is(sent(page), "boats=7");
  },
  async "a reading takes nothing from somebody who types, and another station does"({
    page,
    open,
  }) {
    await open("/settings");
    const name = row(page, "Station name");
    await name.control.fill("Old mole");
    await page.locator("#rename").dispatchEvent("click");
    await is(() => page.locator("#sent").textContent(), "");
    await is(() => name.control.inputValue(), "Old mole");
    await page.locator("#other").dispatchEvent("click");
    await is(() => name.control.inputValue(), "East");
    await name.control.blur();
    await is(sent(page), "");
  },
  async "a list shows what counts when its entries come later"({ page, open }) {
    await open("/settings");
    const pause = row(page, "Pause");
    await page.locator("#pauses").click();
    await is(() => pause.control.inputValue(), "15");
    await pause.control.selectOption("60");
    await is(sent(page), "pause=60");
    await page.locator("#refuse").click();
    await is(() => pause.control.inputValue(), "15");
  },
  async "a control has the name and the explanation of its row"({ page, open }) {
    await open("/settings");
    const light = page.getByRole("switch", { name: "Night light", exact: true });
    await is(() => light.count(), 1);
    await is(row(page, "Night light").description, "Lights the pier until sunrise.");
    const boats = page.getByRole("spinbutton", { name: "Boats", exact: true });
    await is(() => boats.count(), 1);
    // A press on the name leads to the field.
    await page.locator(".jsy-setting__title").filter({ hasText: "Boats" }).click();
    await is(row(page, "Boats").focused, true);
    // A control without a setting belongs to the application and gets only the words.
    const key = page.getByRole("textbox", { name: "Key", exact: true });
    await is(() => key.inputValue(), "own");
    await page.locator("#error").click();
    await is(row(page, "Key").description, "The key is too short.");
  },
};
