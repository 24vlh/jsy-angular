import assert from "node:assert/strict";
import { is } from "../../runner.mjs";

const text = (page, id) => () => page.locator(id).textContent();
/** The words when the line has them. Otherwise the whole line, so that a failure shows it. */
const says = (page, words) => async () => {
  const now = await text(page, "#now")();
  return now.includes(words) ? words : now;
};
const visible = (page) => async () =>
  (await page.locator("jsy-described-fields .jsy-field__error").allTextContents()).map((line) =>
    line.trim(),
  );
const focused = (locator) => () => locator.evaluate((node) => node === document.activeElement);
const box = (page) => page.getByRole("checkbox", { name: "I know the rules" });
const way = (page, name) => page.getByRole("radio", { name });
const speed = (page) => page.getByRole("spinbutton", { name: "Speed" });

/** Everything that does not depend on the way of the boat. */
async function rest(page) {
  await page.locator("#berths").click();
  await page.getByRole("radio", { name: "B4" }).check();
  await page.getByRole("button", { name: "Higher" }).click();
  await box(page).check();
}

export const checks = {
  async "a field comes and goes with the answer that it depends on"({ page, open }) {
    await open("/described");
    await is(() => speed(page).count(), 0);
    await way(page, "Under sail").check();
    await is(() => speed(page).count(), 1);
    await is(() => page.getByLabel("Tug").count(), 0);
    await way(page, "In tow").check();
    await is(() => speed(page).count(), 0);
    await is(() => page.getByLabel("Tug").count(), 1);
  },
  async "only a value whose field applies is sent, and it comes back with its field"({
    page,
    open,
  }) {
    await open("/described");
    await rest(page);
    await way(page, "Under sail").check();
    await speed(page).fill("12");
    await page.locator("#send").click();
    await is(
      text(page, "#sent"),
      "way=sail speed=12 draught=null berth=b4 level=1 rules=true papers=",
    );
    await way(page, "In tow").check();
    await page.getByLabel("Tug").fill("Skua");
    await page.locator("#send").click();
    await is(
      text(page, "#sent"),
      "way=tow tug=Skua draught=null berth=b4 level=1 rules=true papers=",
    );
    await way(page, "Under sail").check();
    await is(() => speed(page).inputValue(), "12");
  },
  async "send shows every problem at once"({ page, open }) {
    await open("/described");
    await is(visible(page), []);
    await page.locator("#send").click();
    await is(visible(page), [
      "Fill in this field.",
      "Fill in this field.",
      "Read the rules first.",
    ]);
    await is(text(page, "#sent"), "not ready");
  },
  async "send leads to the first problem, and then to the next one"({ page, open }) {
    await open("/described");
    await page.locator("#send").click();
    await is(focused(way(page, "Under sail")), true);
    await way(page, "In tow").check();
    await page.locator("#send").click();
    await is(focused(page.getByLabel("Tug")), true);
  },
  async "a wrong value says why in the words of the application"({ page, open }) {
    await open("/described");
    await way(page, "In tow").check();
    const tug = page.getByLabel("Tug");
    await tug.fill("skua");
    await page.keyboard.press("Tab");
    await is(visible(page), ["One word with a capital letter."]);
    await is(() => tug.getAttribute("aria-invalid"), "true");
    await tug.fill("");
    await is(visible(page), ["Name the boat that tows."]);
    await tug.fill("Skua");
    await is(visible(page), []);
  },
  async "a wrong value is quiet until somebody leaves the field"({ page, open }) {
    await open("/described");
    await way(page, "In tow").check();
    await page.getByLabel("Tug").pressSequentially("skua");
    await is(text(page, "#now"), "missing: tug berth level rules");
    await is(visible(page), []);
    await page.keyboard.press("Tab");
    await is(async () => (await visible(page)()).length, 1);
  },
  async "a number says which limit it breaks"({ page, open }) {
    await open("/described");
    await way(page, "Under sail").check();
    await speed(page).fill("31");
    await page.keyboard.press("Tab");
    await is(visible(page), ["Use 30 or less."]);
    await speed(page).fill("2.5");
    await is(visible(page), ["Use a whole number."]);
  },
  async "a field that comes back starts without a message"({ page, open }) {
    await open("/described");
    await rest(page);
    await way(page, "Under sail").check();
    await speed(page).fill("3");
    await way(page, "In tow").check();
    await page.locator("#send").click();
    await is(visible(page), ["Name the boat that tows."]);
    // From one moment to the next nothing is wrong, so nobody asks for the messages.
    await way(page, "Under sail").check();
    await is(says(page, "way=sail"), "way=sail");
    await way(page, "In tow").check();
    await is(() => page.getByLabel("Tug").count(), 1);
    await is(visible(page), []);
  },
  async "a number that nobody can read stays as it is typed and stops the form"({ page, open }) {
    await open("/described");
    await rest(page);
    await way(page, "Under sail").check();
    await speed(page).fill("7");
    await is(says(page, "speed=7"), "speed=7");
    await speed(page).press("End");
    await speed(page).pressSequentially("e");
    await is(text(page, "#now"), "missing: speed");
    await page.keyboard.press("Tab");
    await is(visible(page), ["Use digits only."]);
    await is(() => speed(page).evaluate((node) => node.validity.badInput), true);
    // Taking the letter away is enough.
    await speed(page).press("End");
    await speed(page).press("Backspace");
    await is(() => speed(page).inputValue(), "7");
    await is(says(page, "speed=7"), "speed=7");
  },
  async "a number keeps the way in which it is typed"({ page, open }) {
    await open("/described");
    await rest(page);
    await way(page, "Under sail").check();
    await speed(page).fill("3");
    const draught = page.getByRole("spinbutton", { name: "Draught" });
    // Both are a number that counts, and neither is how a program would write it.
    for (const typed of [".5", "1.50"]) {
      await draught.fill("");
      await draught.pressSequentially(typed);
      await page.keyboard.press("Tab");
      await is(() => draught.inputValue(), typed);
    }
    // On a busy computer the page is drawn while the point is the last sign, and the rest follows.
    for (const [first, last] of [
      ["1.", "50"],
      ["1e", "1"],
      ["-0", ".5"],
    ]) {
      await draught.fill("");
      await is(() => draught.inputValue(), "");
      await draught.evaluate(
        async (field, parts) => {
          const drawn = () =>
            new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50)));
          for (const part of parts) {
            for (const sign of part) field.ownerDocument.execCommand("insertText", false, sign);
            await drawn();
          }
        },
        [first, last],
      );
      assert.equal(await draught.inputValue(), first + last);
    }
    await is(says(page, "draught=-0.5"), "draught=-0.5");
  },
  async "a unit and a hint belong to the field"({ page, open }) {
    await open("/described");
    await way(page, "Under sail").check();
    const words = (locator) => () =>
      locator.evaluate((node) =>
        (node.getAttribute("aria-describedby") ?? "")
          .split(" ")
          .filter(Boolean)
          .map((id) => document.getElementById(id)?.textContent.trim() ?? "missing")
          .join(" "),
      );
    await is(words(speed(page)), "knots");
    await way(page, "In tow").check();
    await is(words(page.getByLabel("Tug")), "As it stands on the bow.");
  },
  async "send leads to a kind of the application"({ page, open }) {
    await open("/described");
    await rest(page);
    await way(page, "Under sail").check();
    await speed(page).fill("3");
    await is(says(page, "level=1"), "level=1");
    await page.locator("#other").click();
    await page.locator("#berths").click();
    await page.getByRole("radio", { name: "A1" }).check();
    await page.locator("#send").click();
    await is(focused(page.getByRole("button", { name: "Higher" })), true);
    await is(() => page.locator(".level-error").allTextContents(), ["Fill in this field."]);
    await page.keyboard.press("Enter");
    await is(() => page.locator(".level-error").count(), 0);
  },
  async "a question without options says so and can be reached"({ page, open }) {
    await open("/described");
    await way(page, "Under sail").check();
    await speed(page).fill("3");
    await page.locator("#send").click();
    const none = page.getByText("The berths are on their way.");
    await is(focused(none), true);
    await page.locator("#berths").click();
    await is(() => none.count(), 0);
    await is(() => page.getByRole("radio", { name: "A1" }).count(), 1);
  },
  async "a file that does not fit stops the form, and its row says why"({ page, open }) {
    await open("/described");
    await rest(page);
    await way(page, "Under sail").check();
    await speed(page).fill("3");
    const file = (name, size) => ({ name, mimeType: "text/plain", buffer: Buffer.alloc(size) });
    await page.locator("input[type=file]").setInputFiles(file("crew.txt", 21));
    await is(text(page, "#now"), "missing: papers");
    await page.locator("#send").click();
    await is(
      () => page.locator(".jsy-file-list__error").allTextContents(),
      ["Larger than 20\u00a0bytes"],
    );
    await is(visible(page), []);
    await page.getByRole("button", { name: "Remove crew.txt" }).click();
    await page.locator("input[type=file]").setInputFiles(file("crew.txt", 20));
    await is(says(page, "papers=crew.txt"), "papers=crew.txt");
  },
  async "another subject starts with its own values and without a trace"({ page, open }) {
    await open("/described");
    await way(page, "Under sail").check();
    await speed(page).fill("5");
    // Nobody can read this, so the form never knew about it. It has to go all the same.
    const draught = page.getByRole("spinbutton", { name: "Draught" });
    await draught.pressSequentially("-");
    await is(() => draught.evaluate((node) => node.validity.badInput), true);
    await box(page).check();
    await page.locator("#send").click();
    await page.locator("#other").click();
    await is(() => speed(page).inputValue(), "4");
    await is(() => draught.evaluate((node) => node.validity.badInput), false);
    await is(() => box(page).isChecked(), false);
    await is(visible(page), []);
  },
  async "a message waits until the press that caused it is over"({ page, open }) {
    await open("/described");
    await way(page, "Under sail").check();
    await speed(page).fill("3");
    // Nobody has left the box yet, so the press on the button is what makes its message due.
    await box(page).focus();
    await is(visible(page), []);
    const send = page.locator("#send");
    await send.hover();
    const before = (await send.boundingBox()).y;
    await page.mouse.down();
    await is(focused(send), true);
    // Somebody holds the button, and it stays below the pointer.
    await page.evaluate(() => new Promise((done) => setTimeout(done, 200)));
    await is(async () => (await send.boundingBox()).y, before);
    await is(visible(page), []);
    await page.mouse.up();
    await is(visible(page), ["Fill in this field.", "Read the rules first."]);
  },
};
