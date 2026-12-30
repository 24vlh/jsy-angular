import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const values = (scope, name) =>
  scope
    .getByRole("list", { name: `${name}, chosen` })
    .locator("li")
    .allInnerTexts();
const mail = (name, place = "example.invalid") => [name, place].join("@");
const wrong = (scope) => scope.locator(".jsy-field__error").allInnerTexts();
/** What the browser does when somebody pastes this text. The checks of the parts use the real clipboard. */
const paste = (field, text) =>
  field.evaluate((node, words) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", words);
    // Firefox takes the words themselves and leaves the other object out.
    const pasted = { clipboardData, dataType: "text/plain", data: words };
    node.dispatchEvent(new ClipboardEvent("paste", { ...pasted, bubbles: true, cancelable: true }));
  }, text);

export const checks = {
  async "a tag is taken, one that is there shows itself and the sixth finds no room"({ example }) {
    const film = example("film-tags");
    const field = film.getByRole("combobox", { name: "Tags" });
    await field.pressSequentially("st");
    await film.getByRole("option", { name: "storm", exact: true }).click();
    await is(() => film.locator("output").textContent(), "tide, harbour, storm");
    await is(() => focused(field), true);
    await field.pressSequentially("Tide");
    await is(() => film.locator(".jsy-tag-field__tag--again").innerText(), "tide");
    await field.press("Enter");
    await is(() => wrong(film), ["“tide” is already there."]);
    await is(() => film.locator("output").textContent(), "tide, harbour, storm");
    await field.fill("pilots, fog, lock");
    await field.press("Enter");
    await is(() => film.locator("output").textContent(), "tide, harbour, storm, pilots, fog");
    await is(() => field.inputValue(), "lock");
    await is(() => wrong(film), ["There is room for 5. Remove one to add another."]);
    await button(film, "Remove harbour").click();
    await field.press("Enter");
    await is(() => film.locator("output").textContent(), "tide, storm, pilots, fog, lock");
  },
  async "a pasted address without a place waits in the field and holds the form back"({ example }) {
    const list = example("guest-list");
    const field = list.getByRole("textbox", { name: "Email addresses" });
    await button(list, "Invite").click();
    await is(() => focused(field), true);
    await is(() => wrong(list), ["Fill in this field."]);
    await paste(field, `${mail("ana")}\n${mail("bo", "example")}\n${mail("cy")}\n`);
    await is(() => values(list, "Email addresses"), [mail("ana"), mail("cy")]);
    await is(() => field.inputValue(), mail("bo", "example"));
    await is(() => wrong(list), ["This is no whole email address."]);
    await button(list, "Invite").click();
    await is(() => focused(field), true);
    await is(() => list.locator("output").textContent(), "");
    await field.fill(mail("bo"));
    await field.press("Enter");
    await button(list, "Invite").click();
    await is(() => list.locator("output").textContent(), "3 invitations are ready to send.");
  },
  async "a word that was confirmed stays when the suggestions come late"({ page, example }) {
    const film = example("film-keywords");
    const field = film.getByRole("combobox", { name: "Keywords" });
    await button(film, "Save").click();
    await is(() => wrong(film), ["Add at least 2."]);
    await field.pressSequentially("tide");
    await page.waitForTimeout(300);
    await field.press("Enter");
    await is(() => values(film, "Keywords"), ["night", "tide"]);
    await page.waitForTimeout(1800);
    await is(() => film.getByRole("option").count(), 0);
    await is(() => values(film, "Keywords"), ["night", "tide"]);
    await field.pressSequentially("fog h");
    await film.getByRole("option", { name: "fog horn" }).click();
    await is(() => values(film, "Keywords"), ["night", "tide", "fog horn"]);
    await film.getByRole("textbox", { name: "People in this film" }).fill("Ines Roth; Marek Holm");
    await button(film, "Save").click();
    await is(() => film.locator("output").textContent(), "Saved with 3 keywords and 2 people.");
  },
};
