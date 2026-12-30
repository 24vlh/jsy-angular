import assert from "node:assert/strict";
import { copying, copyRights, is, keptBy } from "../../runner.mjs";

const part = (page, name) =>
  page.locator("jsy-new-password", { has: page.getByText(name, { exact: true }) });
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const type = (input) => () => input.getAttribute("type");
const word = (page, name) =>
  page.locator("jsy-password, jsy-new-password").getByLabel(name, { exact: true });
const said = (scope) => async () =>
  (await scope.locator("output").allTextContents()).map((line) => line.trim()).filter(Boolean);

export const checks = {
  async "a password can be read and is hidden again before it is sent"({ page, open }) {
    await open("/password");
    const enter = page.locator("#enter");
    const input = word(page, "Password");
    await input.pressSequentially("low tide");
    await is(type(input), "password");
    await button(enter, "Show password").click();
    await is(type(input), "text");
    // What the browser would store and send counts at the moment of sending.
    await page.evaluate(() => {
      const form = document.querySelector("#enter");
      form.addEventListener("submit", () => {
        document.body.dataset.sentAs = form.querySelector("input").type;
      });
    });
    await input.press("Enter");
    await is(() => page.locator("#sent").textContent(), "low tide");
    await is(() => page.locator("body").getAttribute("data-sent-as"), "password");
    await is(type(input), "password");
  },
  async "a password manager learns which password belongs where"({ page, open }) {
    await open("/password");
    const asks = (name) => () => word(page, name).getAttribute("autocomplete");
    await is(asks("Password"), "current-password");
    await is(asks("New password"), "new-password");
    await is(asks("Key of the store"), "off");
  },
  async "an empty password is a problem only after somebody was there"({ page, open }) {
    await open("/password");
    const enter = page.locator("#enter");
    const errors = () => enter.locator(".jsy-field__error").allTextContents();
    await is(errors, []);
    await word(page, "Password").focus();
    await is(errors, []);
    await page.keyboard.press("Tab");
    await is(errors, ["Enter your password."]);
    await word(page, "Password").fill("low tide");
    await is(errors, []);
  },
  async "a suggestion comes when somebody asks, and it can be read"({ page, open }) {
    await open("/password");
    const chosen = part(page, "New password");
    const input = word(page, "New password");
    await is(() => input.inputValue(), "");
    await is(() => button(chosen, "Copy").count(), 0);
    await button(chosen, "Suggest one").click();
    await is(type(input), "text");
    const first = await input.inputValue();
    assert.match(first, /^[a-zA-Z2-9]{5}(-[a-zA-Z2-9]{5}){3}$/);
    await is(() => page.locator("#chosen").textContent(), first);
    await is(() => chosen.locator('[data-jsy-rule="met"]').count(), 3);
    await is(said(chosen), ["A suggestion is in the field, and it can be read"]);
    await button(chosen, "Suggest one").click();
    await is(async () => (await input.inputValue()) === first, false);
    await is(said(chosen), ["A suggestion is in the field, and it can be read"]);
    // It is hidden when it goes, as every password.
    await page.locator("#save").click();
    await is(type(input), "password");
  },
  async "a suggestion is as long as the form wants it"({ page, open }) {
    await open("/password");
    const chosen = part(page, "New password");
    await page.locator("#longer").click();
    await button(chosen, "Suggest one").click();
    await is(async () => (await word(page, "New password").inputValue()).length, 41);
    await is(() => chosen.locator('[data-jsy-rule="met"]').count(), 3);
  },
  "a suggestion is copied, and the next one has not been": copying(
    async ({ page, open, context }) => {
      await context.grantPermissions(copyRights);
      await open("/password");
      const chosen = part(page, "New password");
      await button(chosen, "Suggest one").click();
      await button(chosen, "Copy").click();
      await button(chosen, "Copied").waitFor();
      const value = await word(page, "New password").inputValue();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), value);
      await is(async () => (await said(chosen)()).includes("Copied"), true);
      // "Copied" goes away by itself after a while, so look at the very next picture.
      const buttons = await chosen.evaluate(async (part) => {
        const all = () => [...part.querySelectorAll("button")];
        const text = (node) => node.textContent.trim();
        all()
          .find((node) => text(node) === "Suggest one")
          .click();
        await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
        return all().map(text).filter(Boolean);
      });
      assert.deepEqual(buttons, ["Suggest one", "Copy"]);
    },
  ),
  "without a clipboard the field itself is copied and stays hidden": copying(
    async ({ page, open }) => {
      await open("/password");
      // A page without HTTPS, such as the one of a device in the network, has no clipboard.
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { value: undefined });
        addEventListener("copy", () => {
          const { type, value, selectionStart, selectionEnd } = document.activeElement;
          document.body.dataset.copied = `${type} ${value.slice(selectionStart, selectionEnd)}`;
        });
      });
      const chosen = part(page, "New password");
      const input = word(page, "New password");
      await input.fill("badminton on sundays");
      await button(chosen, "Copy").click();
      await button(chosen, "Copied").waitFor();
      await is(() => page.locator("body").getAttribute("data-copied"), "text badminton on sundays");
      await is(type(input), "password");
      await is(
        () => button(chosen, "Copied").evaluate((node) => node === document.activeElement),
        true,
      );
    },
  ),
  "a copy that the browser refuses leaves the password selected": copying(
    async ({ page, open }) => {
      await open("/password");
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", { value: undefined });
        document.execCommand = () => false;
      });
      const chosen = part(page, "New password");
      const input = word(page, "New password");
      await input.fill("badminton on sundays");
      await button(chosen, "Copy").click();
      await button(chosen, "Selected. Press Ctrl+C to copy.").waitFor();
      await is(type(input), "text");
      await is(() => button(chosen, "Show password").getAttribute("aria-pressed"), "true");
      await is(
        () =>
          input.evaluate(
            (node) =>
              node === document.activeElement &&
              node.value.slice(node.selectionStart, node.selectionEnd),
          ),
        "badminton on sundays",
      );
    },
  ),
  async "an application suggests its own, and a rule that it breaks stays open"({ page, open }) {
    await open("/password");
    const gate = part(page, "Gate");
    await button(gate, "Suggest one").click();
    await is(() => word(page, "Gate").inputValue(), "harbour!7");
    await is(() => gate.locator('[data-jsy-rule="met"]').allTextContents(), ["A sign"]);
    await page.locator("#close").click();
    await is(() => button(gate, "Suggest one").isDisabled(), true);
    // Nobody asked for a suggestion here.
    await is(() => part(page, "Plain").getByRole("button").count(), 1);
  },
  async "a password stands in no address, no store and no message"({ page, open }) {
    await open("/password");
    const gate = part(page, "Gate");
    await button(gate, "Suggest one").click();
    await is(async () => (await said(gate)()).length, 1);
    const places = [
      await keptBy(page),
      ...(await page.evaluate(() => [
        document.body.textContent,
        document.documentElement.outerHTML,
      ])),
    ];
    for (const place of places) assert.ok(!place.includes("harbour!7"), "The password is here too");
  },
  async "an emptied password leaves no trace"({ page, open }) {
    await open("/password");
    const chosen = part(page, "New password");
    await button(chosen, "Suggest one").click();
    await is(said(chosen), ["A suggestion is in the field, and it can be read"]);
    await word(page, "New password").focus();
    await page.locator("#clear").click();
    await is(() => word(page, "New password").inputValue(), "");
    await is(said(chosen), []);
    await is(() => button(chosen, "Copy").count(), 0);
    await is(() => chosen.locator("[data-jsy-rule]").count(), 0);
  },
};
