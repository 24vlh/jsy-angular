import assert from "node:assert/strict";
import { copying, cutOff, is } from "../../runner.mjs";

const part = (page, label) =>
  page.locator("jsy-tag-field", { has: page.locator(".jsy-field__label", { hasText: label }) });
const line = (page, label) => part(page, label).locator(".jsy-tag-field__input");
const value = (page, id) => page.locator(`#${id}`).innerText();
const wrong = (page, label) => part(page, label).locator(".jsy-field__error").allInnerTexts();
const lines = (page, label) => part(page, label).getByRole("option").allInnerTexts();
const said = (page, label) => part(page, label).locator(":scope > [role=status]").textContent();
/** The name of the control with the focus. */
const at = (page) =>
  page.evaluate(() => {
    const here = document.activeElement;
    const label = here.labels?.[0]?.firstChild ?? here;
    return here.getAttribute("aria-label") ?? label.textContent.trim();
  });

export const checks = {
  "a pasted column of thirty gives the good ones and explains three": copying(
    async ({ page, open }) => {
      await open("/tags");
      await page.locator("#copied").focus();
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.press("ControlOrMeta+c");
      const field = line(page, "Numbers");
      await field.focus();
      await page.keyboard.press("ControlOrMeta+v");
      const good = Array.from({ length: 30 }, (_, index) => index + 1)
        .filter((number) => ![7, 12, 21].includes(number))
        .map((number) => `A-${String(number).padStart(2, "0")}`);
      await is(() => value(page, "numbers"), good.join("|"));
      // The wrong ones stay where the person can correct them, and each says why.
      await is(() => field.inputValue(), "A7, A-03, ?");
      await is(
        () => wrong(page, "Numbers"),
        ["“A7”, “?”: A number looks like A-07.", "“A-03” is already there."],
      );
      await is(
        () => part(page, "Numbers").locator(".jsy-tag-field__tag--again").innerText(),
        "A-03",
      );
      await is(() => field.getAttribute("aria-invalid"), "true");
      await is(() => said(page, "Numbers"), "27 added.");
      await is(() => at(page), "Numbers");
      await is(
        () => part(page, "Numbers").locator(".jsy-field__label").innerText(),
        "Numbers\n27 of 28",
      );

      // One place is left for two corrected values. The second one stays and says so.
      await field.fill("A-07; A-12");
      await page.keyboard.press("Enter");
      await is(async () => (await value(page, "numbers")).endsWith("|A-30|A-07"), true);
      await is(() => field.inputValue(), "A-12");
      await is(() => wrong(page, "Numbers"), ["There is room for 28. Remove one to add another."]);
      await part(page, "Numbers").getByRole("button", { name: "Remove A-01", exact: true }).click();
      await is(() => at(page), "Remove A-02");
      await field.press("Enter");
      await is(async () => (await value(page, "numbers")).endsWith("|A-07|A-12"), true);
      await is(() => field.inputValue(), "");
      await is(() => wrong(page, "Numbers"), []);
    },
  ),
  async "a suggestion that comes late changes nothing that was decided"({ page, open }) {
    await open("/tags");
    const field = line(page, "Keywords");
    const answer = () => page.locator("#answer").evaluate((it) => it.click());
    // In one piece, because a busy computer would make a pause between two letters.
    await field.focus();
    await page.keyboard.insertText("tide");
    // The field waits a moment before it asks.
    await is(() => value(page, "asked"), "[tide]");
    await page.keyboard.press("Enter");
    await is(() => value(page, "keywords"), "tide");
    await answer();
    await page.waitForTimeout(200);
    assert.deepEqual(await lines(page, "Keywords"), []);
    assert.equal(await value(page, "keywords"), "tide");
    assert.equal(await field.inputValue(), "");

    // Two questions, and the older answer comes when the newer one is already asked.
    await page.keyboard.insertText("fog");
    await is(() => value(page, "asked"), "[tide][fog]");
    await page.keyboard.insertText(" h");
    await is(() => value(page, "asked"), "[tide][fog][fog h]");
    await answer();
    await page.waitForTimeout(200);
    assert.equal(
      await part(page, "Keywords").getByRole("option", { name: "fog", exact: true }).count(),
      0,
    );
    await answer();
    await is(() => lines(page, "Keywords"), ["fog horn", "Add “fog h”"]);
    // The word that somebody can add is no suggestion, so it is not counted as one.
    await is(() => said(page, "Keywords"), "1 suggestion");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await is(() => value(page, "keywords"), "tide|fog horn");
    await is(() => at(page), "Keywords");
  },
  async "a list that changes under a press takes no other word"({ page, open }) {
    await open("/tags");
    const field = line(page, "Harbours");
    const bristol = part(page, "Harbours").getByRole("option", { name: "Bristol", exact: true });
    await field.click();
    await page.keyboard.type("b");
    await bristol.hover();
    const place = async () => (await lines(page, "Harbours")).indexOf("Bristol");
    const before = await place();
    await page.mouse.down();
    await page.keyboard.type("r");
    // Another word stands below the pointer now.
    await is(place, before - 1);
    await page.mouse.up();
    await page.keyboard.type("i");
    await is(() => field.inputValue(), "bri");
    assert.equal(await value(page, "chosen"), "Brest");
    await bristol.click();
    await is(() => value(page, "chosen"), "Brest|Bristol");
  },
  async "Backspace goes to the last value before it removes one, and the focus is never lost"({
    page,
    open,
  }) {
    await open("/tags");
    const field = line(page, "Harbours");
    await field.focus();
    await page.keyboard.type("oslo,riga;");
    await is(() => value(page, "chosen"), "Brest|oslo|riga");
    await page.keyboard.press("Backspace");
    await is(() => at(page), "Remove riga");
    await is(() => value(page, "chosen"), "Brest|oslo|riga");
    await page.keyboard.press("Backspace");
    await is(() => value(page, "chosen"), "Brest|oslo");
    await is(() => at(page), "Remove oslo");
    await is(() => said(page, "Harbours"), "riga removed.");
    await page.keyboard.press("Home");
    await is(() => at(page), "Remove Brest");
    await page.keyboard.press("Delete");
    await is(() => at(page), "Remove oslo");
    await page.keyboard.press("Delete");
    await is(() => value(page, "chosen"), "");
    await is(() => at(page), "Harbours");
    // Whoever types on a value goes on in the field.
    await page.keyboard.type("bergen,");
    await is(() => value(page, "chosen"), "Bergen");
    await page.keyboard.press("ArrowLeft");
    await is(() => at(page), "Remove Bergen");
    await page.keyboard.type("br");
    await is(() => field.inputValue(), "br");
    await is(() => lines(page, "Harbours"), ["Brest", "Bristol", "Add “br”"]);
    // In a language from right to left the values stand on the other side.
    await field.fill("");
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    await page.keyboard.press("ArrowLeft");
    await is(() => at(page), "Harbours");
    await page.keyboard.press("ArrowRight");
    await is(() => at(page), "Remove Bergen");
    // The values are one stop for the Tab key, together with the field.
    await page.keyboard.press("Shift+Tab");
    await is(async () => (await at(page)).includes("Bergen"), false);
  },
  async "a finger takes a suggestion and removes a value at 390 pixels"({ page, open }) {
    await page.setViewportSize({ width: 390, height: 844 });
    await open("/tags");
    const field = line(page, "Harbours");
    await field.tap();
    await is(() => lines(page, "Harbours"), ["Bergen", "Bristol", "Calais"]);
    await part(page, "Harbours").getByRole("option", { name: "Calais" }).tap();
    await is(() => value(page, "chosen"), "Brest|Calais");
    // The keyboard of a phone names no key. It only changes the text.
    await page.keyboard.insertText("oslo");
    await page.keyboard.insertText(",");
    await is(() => value(page, "chosen"), "Brest|Calais|oslo");
    const cross = part(page, "Harbours").getByRole("button", { name: "Remove Brest" });
    const { width, height } = await cross.boundingBox();
    assert.ok(width >= 24 && height >= 24, `The cross is ${width} by ${height}`);
    await cross.tap();
    await is(() => value(page, "chosen"), "Calais|oslo");
    await is(() => cutOff(page), []);
  },
  async "keys that come faster than the page is drawn meet the present values"({ page, open }) {
    await open("/tags");
    await line(page, "Harbours").focus();
    await page.keyboard.type("oslo,riga,");
    await is(() => value(page, "chosen"), "Brest|oslo|riga");
    // All of this happens in one turn, as on a computer that is busy with something else.
    const sent = await page.evaluate(() => {
      const form = document.querySelector("form");
      const sends = (name) => new FormData(form).getAll(name).join("|");
      const field = (label) =>
        [...form.querySelectorAll("input")].find(
          (it) => it.labels?.[0]?.textContent.trim() === label,
        );
      const press = (key) =>
        document.activeElement.dispatchEvent(
          new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
        );
      const sent = [];
      for (const key of ["Backspace", "Backspace", "Backspace"]) press(key);
      sent.push(sends("harbour"));
      press("Delete");
      sent.push(sends("harbour"), document.activeElement.labels?.[0]?.textContent.trim());
      field("Piers").focus();
      for (const key of ["ArrowDown", "Enter", "ArrowDown", "Enter"]) press(key);
      sent.push(sends("pier"));
      field("Berth").focus();
      for (const key of ["ArrowUp", "Enter"]) press(key);
      sent.push(sends("berth"));
      return sent;
    });
    assert.deepEqual(sent, ["Brest", "", "Harbours", "North|South", "South"]);
    await is(() => value(page, "chosen"), "");
  },
  async "leaving the page with a word that nobody confirmed ends quietly"({ page, open }) {
    await open("/tags");
    await line(page, "Harbours").focus();
    await page.keyboard.type("Oslo");
    // Without a press the field still has the focus when Angular takes it away.
    await page.evaluate(() => document.querySelector("nav a").click());
    await is(() => page.locator("jsy-tag-field").count(), 0);
  },
  async "a word that nobody confirmed is kept, and the press that left it counts"({ page, open }) {
    await open("/tags");
    await line(page, "Harbours").click();
    await page.keyboard.type("Oslo");
    await page.locator("#send").click();
    await is(() => value(page, "chosen"), "Brest|Oslo");
    await is(() => value(page, "sent"), "Brest|Oslo");
    // A value that is there already leaves nothing to correct. A wrong one does.
    await line(page, "Harbours").fill("brest");
    await page.locator("#send").click();
    await is(() => line(page, "Harbours").inputValue(), "");
    await line(page, "Numbers").fill("seven");
    await page.locator("#send").click();
    await is(() => line(page, "Numbers").inputValue(), "seven");
    await is(() => wrong(page, "Numbers"), ["A number looks like A-07."]);
    // Enter in an empty field sends the form, as in every other field.
    await line(page, "Harbours").focus();
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Delete");
    await page.keyboard.press("Enter");
    await is(() => value(page, "sent"), "Brest");
    // A field that is only shown keeps its values.
    await page.locator("#fix").click();
    await is(() => part(page, "Harbours").getByRole("button").count(), 0);
    await line(page, "Harbours").focus();
    await page.keyboard.press("Backspace");
    await page.keyboard.press("ArrowDown");
    assert.deepEqual(await lines(page, "Harbours"), []);
    assert.equal(await value(page, "chosen"), "Brest");
  },
};
