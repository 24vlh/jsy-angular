import { is } from "../../runner.mjs";

/** The page changes by itself. A real press would take the focus along. */
const change = (page) => page.locator("#less").evaluate((button) => button.click());
/** Only Chromium says when the focus falls away, so each of these has to hold without a word of the browser. */
export const checks = {
  async "a file that goes away gives the focus to the one that is left"({ page, open }) {
    await open("/removed");
    const files = page.locator("jsy-code-files");
    await files.getByRole("tab", { name: "reading.json" }).focus();
    await change(page);
    await is(() => files.getByRole("tab").count(), 0);
    await is(() => page.evaluate(() => document.activeElement.localName), "pre");
    await is(
      () => files.evaluate((it) => it.contains(document.activeElement)),
      true,
      "The focus fell out of the files",
    );
  },
  async "a choice that goes away gives the focus to the link"({ page, open }) {
    await open("/removed");
    const share = page.locator("jsy-sharing");
    await share.getByRole("radio", { name: "This part" }).focus();
    await change(page);
    await is(() => share.getByRole("radio").count(), 0);
    await is(() => page.evaluate(() => document.activeElement.value), "https://example.org/pier");
  },
  async "a message goes on with its time when its button is gone"({ page, open }) {
    await open("/removed");
    await page.getByRole("button", { name: "Undo" }).focus();
    // Whoever is in the message keeps it.
    await page.waitForTimeout(2000);
    await page.keyboard.press("Enter");
    const message = page.locator("jsy-announcements .jsy-notice__title");
    await is(() => message.allTextContents(), ["Report is back"]);
    await message.waitFor({ state: "detached", timeout: 6000 });
  },
};
