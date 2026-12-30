import assert from "node:assert/strict";
import { is, keptBy } from "../../runner.mjs";

const dialog = (page) => page.getByRole("dialog", { name: "Confirm that it is you" });
const secret = (page) => dialog(page).getByLabel("Your password", { exact: true });
const digits = (page) => dialog(page).getByLabel("Your code");
const goOn = (page) => dialog(page).getByRole("button", { name: "Delete", exact: true });
const log = (page) => page.locator("#log").textContent();
const said = (page) => page.locator("#said").textContent();
const focused = (place) => place.evaluate((it) => it === document.activeElement);
const gone = (page) => is(() => page.locator("jsy-proof-dialog").count(), 0);
const press = (page, ...names) =>
  names.reduce(
    (before, name) => before.then(() => page.locator(`#${name}`).click()),
    Promise.resolve(),
  );

export const checks = {
  async "refused work goes on by itself after the proof"({ page, open }) {
    await open("/proof");
    await press(page, "north");
    await dialog(page).getByText("Delete the backup north.").waitFor();
    await is(() => focused(secret(page)), true);
    const name = dialog(page).locator('input[autocomplete="username"]');
    assert.deepEqual([await name.inputValue(), await name.isVisible()], ["ines", false]);
    await page.keyboard.insertText("anchor");
    await page.keyboard.press("Enter");
    await gone(page);
    await is(() => log(page), "refused north, checked, removed north");
    await is(() => said(page), "north: done");
    await is(() => focused(page.locator("#north")), true);
    // The server still believes it, so nobody asks again.
    await press(page, "north");
    await is(() => said(page), "north: done, north: done");
    await gone(page);
  },
  async "a proof that does not fit says so and can be corrected"({ page, open }) {
    await open("/proof");
    await press(page, "strong", "north");
    await secret(page).fill("anchor");
    await goOn(page).click();
    await dialog(page).getByText("This is still empty.").waitFor();
    await is(() => focused(digits(page)), true);
    assert.equal(await log(page), "refused north");
    // The last digit sends it.
    await page.keyboard.insertText("111111");
    await dialog(page).getByRole("alert").getByText("That is not right.").waitFor();
    await is(() => digits(page).inputValue(), "");
    await is(() => focused(secret(page)), true);
    await digits(page).focus();
    await page.keyboard.insertText("246 810");
    await gone(page);
    await is(() => log(page), "refused north, checked both, checked both, removed north");
  },
  async "leaving a proof changes nothing, also while the server checks it"({ page, open }) {
    await open("/proof");
    await press(page, "hold", "north");
    await secret(page).fill("anchor");
    await page.keyboard.press("Enter");
    await is(() => log(page), "refused north, checked");
    await dialog(page).getByRole("button", { name: "Cancel" }).click();
    await gone(page);
    await is(() => said(page), "north: left");
    await press(page, "open");
    await is(() => log(page), "refused north, checked, stopped");
    await press(page, "north");
    // The late answer counts at the server. Until somebody asks again, nothing was done with it.
    await is(() => said(page), "north: left, north: done");
  },
  async "two at once ask for one proof"({ page, open }) {
    await open("/proof");
    await press(page, "both");
    await secret(page).waitFor();
    await is(() => page.locator("jsy-proof-dialog").count(), 1);
    await page.keyboard.insertText("anchor");
    await page.keyboard.press("Enter");
    await is(() => said(page), "north: done, south: done");
    await is(
      () => log(page),
      "refused north, refused south, checked, removed north, removed south",
    );
    await gone(page);
  },
  async "a page that closes takes the question for a proof with it"({ page, open }) {
    await open("/proof");
    await press(page, "north");
    await secret(page).fill("anchor");
    await page.evaluate(() =>
      dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })),
    );
    await gone(page);
    await is(() => said(page), "north: left");
    const places = await keptBy(page);
    assert.ok(!places.includes("anchor"), `Something is kept: ${places}`);
  },
  async "a second refusal and every other failure go to the caller"({ page, open }) {
    await open("/proof");
    await press(page, "fail");
    await is(() => said(page), "fail: The harbour is closed.");
    await gone(page);
    await press(page, "sink");
    await secret(page).fill("anchor");
    await page.keyboard.press("Enter");
    await is(() => log(page), "refused sink, checked, refused sink");
    await is(
      () => said(page),
      "fail: The harbour is closed., sink: Refused until somebody proves that it is them.",
    );
    await gone(page);
  },
  async "a passkey stands first in a proof and can be the only way"({ page, open }) {
    await open("/proof");
    await press(page, "key", "north");
    const key = dialog(page).getByRole("button", { name: "Use a passkey" });
    await is(() => focused(key), true);
    await is(() => secret(page).isVisible(), true);
    await page.keyboard.press("Escape");
    await is(() => said(page), "north: left");
    await press(page, "only", "north");
    await key.waitFor();
    await is(() => goOn(page).count(), 0);
    await page.keyboard.press("Enter");
    await is(() => said(page), "north: left, north: done");
    await is(() => log(page), "refused north, refused north, passkey, removed north");
  },
  async "a proof opens above a confirmation"({ page, open }) {
    await open("/proof");
    await press(page, "sure");
    const sure = page.getByRole("alertdialog", { name: "Delete it?" });
    await sure.getByRole("button", { name: "Continue" }).click();
    await secret(page).waitFor();
    await page.keyboard.press("Escape");
    await sure.getByRole("alert").getByText("It is still there.").waitFor();
    await sure.getByRole("button", { name: "Continue" }).click();
    await secret(page).fill("anchor");
    await page.keyboard.press("Enter");
    await is(() => said(page), "sure true");
    await is(() => page.locator("jsy-confirm-dialog, jsy-proof-dialog").count(), 0);
  },
};
