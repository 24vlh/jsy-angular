import assert from "node:assert/strict";
import { is } from "../runner.mjs";

export const checks = {
  async "the rules of a password tick off"({ example }) {
    const password = example("first-password");
    const field = password.getByLabel("New password", { exact: true });
    await field.fill("Ines");
    await field.blur();
    await password.locator('[data-jsy-rule="open"]').first().waitFor();
    await field.fill("low tide at the pier");
    await password.locator('[data-jsy-rule="met"]').nth(2).waitFor();
  },
  async "a suggestion can be read and meets the rules"({ example }) {
    const password = example("first-password");
    await password.getByRole("button", { name: "Suggest one" }).click();
    const field = password.getByLabel("New password", { exact: true });
    await is(() => field.getAttribute("type"), "text");
    await password.locator('[data-jsy-rule="met"]').nth(2).waitFor();
    await password.getByRole("button", { name: "Copy" }).waitFor();
  },
  async "recovery codes do not go before they are kept"({ page, example }) {
    const desk = example("desk-codes");
    await desk.getByRole("button", { name: "Make new recovery codes" }).click();
    const codes = page.getByRole("dialog", { name: "Your new recovery codes" });
    await codes.getByText("f4kp-92xm").waitFor();
    await page.keyboard.press("Escape");
    const question = page.getByRole("alertdialog", { name: "Leave without the codes?" });
    await question.getByRole("button", { name: "Stay here" }).click();
    await codes.getByRole("checkbox").check();
    await codes.getByRole("button", { name: "Done" }).click();
    // The guide also shows the source of the example, so only the control itself is counted.
    await is(() => page.locator("jsy-recovery-codes").count(), 0);
    await is(() => codes.count(), 0);
    await is(() => question.count(), 0);
  },
  async "an app for codes is connected with its first code"({ page, example }) {
    const desk = example("desk-app");
    const picture = desk.getByRole("img", { name: "Picture for the camera of the app" });
    // All 421 dark squares are there. A damaged drawing has a size too, and it is only white.
    const squares = (it) => {
      const side = 37;
      const size = side * 8;
      const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
      const brush = canvas.getContext("2d");
      brush.drawImage(it, 0, 0, size, size);
      const { data } = brush.getImageData(0, 0, size, size);
      let dark = 0;
      for (let y = 4; y < size; y += 8)
        for (let x = 4; x < size; x += 8) if (data[(y * size + x) * 4] < 128) dark += 1;
      return dark;
    };
    await is(() => picture.evaluate((it) => it.complete && it.naturalWidth > 0), true);
    assert.equal(await picture.evaluate(squares), 421);
    await desk.getByLabel("The code that the app shows now").focus();
    await page.keyboard.insertText("000 000");
    await desk.getByRole("button", { name: "Get a new key" }).click();
    await desk.getByLabel("The code that the app shows now").focus();
    await page.keyboard.insertText("111 111");
    await desk.getByText("This code does not fit.").waitFor();
    await page.keyboard.insertText("246 810");
    await desk.getByText("The app is connected.").waitFor();
  },
  async "a backup goes only after the password"({ page, example }) {
    const desk = example("desk-backups");
    await desk.getByRole("button", { name: "Delete the backup of Monday" }).click();
    const proof = page.getByRole("dialog", { name: "Confirm that it is you" });
    await proof.getByText("Delete the backup of Monday.").waitFor();
    await page.keyboard.insertText("anchor");
    await page.keyboard.press("Enter");
    await desk.getByText("The backup of Monday is gone.").waitFor();
    await desk.getByRole("button", { name: "Delete the backup of Tuesday" }).click();
    await desk.getByText("The backup of Tuesday is gone.").waitFor();
  },
  async "a pasted code opens the gate"({ page, example }) {
    const gate = example("gate-code");
    await gate.getByLabel("Code of the gate").focus();
    await page.keyboard.insertText("24 68");
    await gate.getByText("The gate is open").waitFor();
  },
  async "a cancelled passkey leaves the way with a password"({ page, example }) {
    const desk = example("harbour-desk");
    await desk.getByLabel("What happens with the passkey").selectOption("cancels");
    await desk.getByRole("button", { name: "Sign in with a passkey" }).click();
    await desk.getByText("No passkey was used").waitFor();
    await desk.getByLabel("Password", { exact: true }).fill("low tide");
    await page.keyboard.press("Enter");
    await desk.getByRole("heading", { name: "One more step" }).waitFor();
    await desk.getByLabel("Code", { exact: true }).focus();
    await page.keyboard.insertText("246 810");
    await desk.getByRole("heading", { name: "Good morning" }).waitFor();
  },
};
