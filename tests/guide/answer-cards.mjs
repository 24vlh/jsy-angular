import { is } from "../runner.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (locator) => locator.evaluate((node) => node === document.activeElement);
const said = (scope, text) => is(() => scope.getByRole("status").innerText(), text);
const marks = (scope) => scope.locator(".jsy-question__result:visible").allInnerTexts();
const disabled = (locator) => locator.getAttribute("aria-disabled");

export const checks = {
  async "the button checks the choice and Start again clears it"({ page, example }) {
    const unit = example("unit-choice");
    const check = button(unit, "Check the answer");
    await is(() => disabled(check), "true");
    await unit.getByRole("radio").last().press("Space");
    // An arrow key only changes the choice.
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowDown");
    await said(unit, "Choose one answer.");
    await check.press("Enter");
    await said(unit, "Incorrect. Seconds measure time.");
    await is(() => marks(unit), ["Correct", "Not correct"]);
    await is(() => focused(check), true);
    await button(unit, "Start again").press("Enter");
    await said(unit, "Choose one answer.");
    await is(() => marks(unit), []);
    await is(() => focused(unit.getByRole("radio").first()), true);
  },
  async "a card turns once and marks the answer after it"({ page, example }) {
    const charts = example("tide-practice");
    const [instant, flip] = [0, 1].map((index) => charts.locator("jsy-question").nth(index));
    await instant.getByRole("radio").first().press("Space");
    await said(instant, "Incorrect. B is the crest.");
    await is(() => marks(instant), ["Not correct", "Correct"]);
    await flip.getByRole("radio").first().press("Space");
    await said(flip, "Correct. A rises by 2 m.");
    await is(() => marks(flip), ["Correct"]);
    await is(() => flip.locator(".jsy-answer-card--flipping").count(), 0);
    await button(charts, "Swap questions").click();
    await is(() => charts.locator("input:checked").count(), 0);
    await said(flip, "Choose one answer.");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await flip.getByRole("radio").last().press("Space");
    await said(flip, "Correct. B is the crest.");
  },
  async "a recall card hides its answer until a person turns it"({ example }) {
    const recall = example("mental-recall");
    const card = recall.getByRole("button");
    const heard = async () => /Tidal range/.test(await card.ariaSnapshot());
    await is(heard, false);
    await card.press("Space");
    await is(heard, true);
    await is(() => card.getAttribute("aria-expanded"), "true");
    await is(async () => /Tidal range/.test(await recall.getByRole("status").innerText()), true);
    await card.press("Enter");
    await is(heard, false);
    await is(() => focused(card), true);
  },
  async "several definitions stay open"({ example }) {
    const glossary = example("glossary-entry");
    for (const index of [0, 1]) await glossary.locator("summary").nth(index).press("Enter");
    await glossary.getByText("The low point between two crests.").waitFor();
    await glossary.getByText("The highest point of a wave.").waitFor();
  },
  async "a late result never marks another set of answers"({ example }) {
    const set = example("chart-notes");
    const check = button(set, "Check the answer");
    const reply = button(set, "Return result");
    const option = (name) => set.getByRole("checkbox", { name });
    await option("Time").press("Space");
    await option("Wind speed").press("Space");
    await check.press("Space");
    await said(set, "Checking");
    await is(() => disabled(check), "true");
    await reply.click();
    await said(set, "Check the axes. Read time across and water height up.");
    await is(() => marks(set), ["Correct", "Not correct", "Also correct"]);
    await check.click();
    await option("Wind speed").uncheck();
    await option("Water height").check();
    await reply.click();
    await said(set, "Choose every answer that fits.");
    await is(() => marks(set), []);
    await check.click();
    await button(set, "Simulate failure").click();
    await said(set, "The answer could not be checked. Try again.");
    await check.click();
    await reply.click();
    await said(set, "Correct. Time and height give the two coordinates.");
  },
};

export const phone = {
  async "a tap answers and turns a card"({ example }) {
    const flip = example("tide-practice").locator("jsy-question").last();
    await flip.getByText("B · 3 m to 1 m").tap();
    await said(flip, "Incorrect. A rises by 2 m.");
    await button(flip, "Start again").tap();
    await said(flip, "Choose one answer.");
    const card = example("mental-recall").getByRole("button");
    await card.tap();
    await is(() => card.getAttribute("aria-expanded"), "true");
  },
};
