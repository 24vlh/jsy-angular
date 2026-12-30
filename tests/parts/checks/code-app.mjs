import assert from "node:assert/strict";
import { clipboard, copying, copyRights, is, keptBy } from "../../runner.mjs";

const picture = (page) => page.getByRole("img", { name: "Picture for the camera of the app" });
const key = (page, text = "anch orab cdef gh") => page.getByText(text, { exact: true });
const digits = (page) => page.getByLabel("The code that the app shows now");
const opens = (page) => page.getByRole("link", { name: "Open the app for codes" });
const ready = async (page, open) => {
  await open("/code-app");
  await digits(page).waitFor();
};
const write = async (page, code) => {
  await digits(page).focus();
  await page.keyboard.insertText(code);
};

export const checks = {
  "a computer shows the picture first and has the key without a camera": copying(
    async ({ page, context, open }) => {
      await context.grantPermissions(copyRights);
      await ready(page, open);
      await picture(page).waitFor();
      await is(() => key(page).isVisible(), false);
      await is(() => opens(page).count(), 0);
      await page.getByText("Without a camera").click();
      await key(page).waitFor();
      // Four signs at a time are for the eye. The app gets the key as it is.
      await page.getByRole("button", { name: "Copy the key" }).click();
      await page.getByRole("button", { name: "Copy the key" }).getByText("Copied").waitFor();
      assert.equal(await clipboard(page), "anchorabcdefgh");
    },
  ),
  async "on a phone the app opens from the page and the key is at hand"({ page, open }) {
    await ready(page, open);
    await opens(page).waitFor();
    assert.equal(
      await opens(page).getAttribute("href"),
      "otpauth://totp/Harbour?secret=anchorabcdefgh",
    );
    await is(() => key(page).isVisible(), true);
    await is(() => picture(page).isVisible(), false);
    await page.getByText("The app is on another device").click();
    await picture(page).waitFor();
  },
  async "a picture that does not load opens the way with the key"({ page, open }) {
    await ready(page, open);
    await picture(page).waitFor();
    await page.locator("#broken").click();
    await page.getByText("The picture did not load. Use the key.").waitFor();
    await is(() => key(page).isVisible(), true);
    await is(() => picture(page).count(), 0);
  },
  async "a wrong code of the app says so and the next one replaces it"({ page, open }) {
    await ready(page, open);
    await write(page, "111111");
    await page.getByText("This code does not fit.").waitFor();
    await is(() => digits(page).getAttribute("aria-invalid"), "true");
    await page.keyboard.insertText("333333");
    await is(() => page.locator("#sent").textContent(), "111111 333333");
    await is(() => page.getByText("This code does not fit.").count(), 0);
  },
  async "an expired key goes with everything that belongs to it"({ page, open }) {
    await ready(page, open);
    await write(page, "222222");
    const notice = page.getByRole("group", { name: "This key no longer works" });
    await is(() => notice.evaluate((it) => it === document.activeElement), true);
    await is(() => picture(page).count(), 0);
    await is(() => key(page).count(), 0);
    await is(() => digits(page).count(), 0);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await digits(page).waitFor();
    await is(() => digits(page).inputValue(), "");
    await is(() => page.locator("#code").textContent(), "");
    await is(() => page.evaluate(() => document.activeElement?.textContent), "Without a camera");
    await page.keyboard.press("Enter");
    await key(page, "buoy abcd efgh").waitFor();
  },
  async "the key of an app leaves no trace"({ page, open }) {
    await ready(page, open);
    await write(page, "333333");
    await is(() => page.locator("#sent").textContent(), "333333");
    const places = await keptBy(page);
    assert.ok(!/anch|3333/.test(places), `Something is kept: ${places}`);
  },
};
