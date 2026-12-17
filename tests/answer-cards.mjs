import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const marked = (card) => card.locator(".jsy-question__result:visible");
const status = (card, text) =>
  card
    .getByRole("status")
    .and(card.getByText(text, { exact: true }))
    .waitFor();

async function holdFlip(card) {
  // Pause the real CSS animation at its edge, independently of machine speed.
  await card.evaluate((el) => {
    const surface = el.querySelector(".jsy-answer-card");
    const observer = new MutationObserver(() => {
      const flip = surface.getAnimations().find((a) => a.animationName === "jsy-answer-flip");
      if (!flip) return;
      observer.disconnect();
      flip.pause();
      flip.currentTime = flip.effect.getTiming().duration * 0.45;
    });
    observer.observe(surface, { attributes: true, attributeFilter: ["class"] });
  });
}

async function turn(card, index) {
  await holdFlip(card);
  await card.getByRole("radio").nth(index).press("Space");
  const surface = card.locator(".jsy-answer-card--flipping");
  await surface.waitFor();
  assert.ok(
    await surface.evaluate(
      (el) =>
        getComputedStyle(el).transform !== "none" &&
        el
          .getAnimations()
          .some((a) => a.animationName === "jsy-answer-flip" && a.playState === "paused"),
    ),
  );
  assert.equal(await marked(card).count(), 0);
  assert.equal(await card.getByRole("status").textContent(), "Checking…");
  return surface;
}

export async function expectClearedAnswer(card) {
  await card.locator(".jsy-answer-card--flipping").waitFor({ state: "detached" });
  await status(card, "Choose A or B.");
  assert.equal(await card.locator("input:checked").count(), 0);
  assert.equal(await marked(card).count(), 0);
}

export async function answerFlow(page) {
  const charts = page.locator("tide-practice");
  const instant = charts.locator("jsy-question").first();
  const flip = charts.locator("jsy-question").last();
  const swap = button(charts, "Swap questions");
  await instant.getByRole("radio").first().press("Space");
  await status(instant, "Incorrect. B is the crest.");
  assert.deepEqual(await marked(instant).allTextContents(), ["Incorrect", "Correct"]);
  const initial = await instant.locator("fieldset").innerText();
  const surface = await turn(flip, 1);
  await page.keyboard.press("ArrowLeft");
  await flip.locator('input[value="a"]:checked:focus').waitFor();
  assert.equal(await marked(flip).count(), 0);
  await surface.evaluate((el) =>
    el
      .getAnimations()
      .find((a) => a.animationName === "jsy-answer-flip")
      .finish(),
  );
  await status(flip, "Correct. A rises by 2 m.");
  assert.deepEqual(await marked(flip).allTextContents(), ["Correct"]);
  assert.ok(await instant.getByRole("radio").first().isChecked());
  await turn(flip, 1);
  await button(flip, "Try again").press("Enter");
  await expectClearedAnswer(flip);
  await flip.locator("input[value=a]:focus").waitFor();
  await turn(flip, 0);
  await swap.click();
  await flip.getByText("Which point is the crest?").waitFor();
  await expectClearedAnswer(instant);
  await expectClearedAnswer(flip);
  await flip.getByRole("radio").first().press("Space");
  await status(flip, "Incorrect. B is the crest.");
  assert.equal(await flip.locator("fieldset").innerText(), initial);
  await turn(flip, 1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await status(flip, "Correct. B is the crest.");
  await flip.getByRole("radio").first().press("Space");
  await status(flip, "Incorrect. B is the crest.");
  assert.equal(await flip.locator(".jsy-answer-card--flipping").count(), 0);

  const recall = page.locator("mental-recall");
  const face = recall.getByRole("button");
  assert.doesNotMatch(await face.ariaSnapshot(), /Tidal range/);
  await face.press("Space");
  await recall.locator("button[aria-expanded=true]:focus").waitFor();
  assert.match(await face.ariaSnapshot(), /Tidal range/);
  assert.doesNotMatch(await face.ariaSnapshot(), /Answer in your head/);
  assert.match(await recall.getByRole("status").textContent(), /Tidal range/);
  assert.equal(
    await recall.locator(".jsy-answer-card__turn").evaluate((el) => el.getAnimations().length),
    0,
  );
  await face.press("Enter");
  await recall.locator("button[aria-expanded=false]:focus").waitFor();
  assert.equal(await recall.getByRole("status").innerText(), "");
  const glossary = page.locator("glossary-entry");
  for (const i of [0, 1]) await glossary.locator("summary").nth(i).press("Enter");
  assert.equal(await glossary.locator("details[open]").count(), 2);
  await glossary.getByText("The low point between two crests.").waitFor();
  await checkSet(page);
}

async function checkSet(page) {
  const set = page.locator("chart-notes");
  const check = button(set, "Check answers");
  const reply = button(set, "Return result");
  const options = set.getByRole("checkbox");
  assert.ok(await check.isDisabled());
  await options.nth(1).press("Space");
  await options.first().press("Space");
  await set.getByRole("button", { name: "Check answers", disabled: false }).waitFor();
  await check.press("Space");
  await status(set, "Waiting for a result…");
  assert.ok(await check.isDisabled());
  await reply.click();
  await status(set, "Check the axes. Read time across and water height up.");
  assert.deepEqual(await marked(set).allTextContents(), ["Correct", "Incorrect", "Missed"]);
  await check.click();
  await status(set, "Waiting for a result…");
  await options.nth(1).uncheck();
  await options.nth(2).check();
  await reply.click();
  await status(set, "Choose two readings.");
  assert.equal(await marked(set).count(), 0);
  await check.click();
  await status(set, "Waiting for a result…");
  await button(set, "Simulate failure").click();
  await status(set, "Unable to check. Try again.");
  await check.click();
  await status(set, "Waiting for a result…");
  await reply.click();
  await status(set, "Correct. Time and height give the two coordinates.");
  await check.click();
  await status(set, "Waiting for a result…");
  await button(set, "Try again").click();
  await status(set, "Choose two readings.");
  await reply.click();
  await status(set, "Choose two readings.");
  assert.equal(await set.locator("input:checked").count(), 0);
}

export async function answerEvents(page) {
  const unit = page.locator("unit-choice");
  await unit.evaluate((el) => {
    const host = window.ng.getComponent(el);
    window.responses = [];
    host.check = (request) => window.responses.push(request);
    const card = window.ng.getComponent(el.querySelector("jsy-question"));
    window.resets = [];
    card.resetRequested.subscribe((id) => window.resets.push(id));
  });
  const first = unit.getByRole("radio").first();
  await first.press("Space");
  await status(unit, "Checking…");
  await button(unit, "Try again").click();
  await expectClearedAnswer(unit);
  await first.press("Space");
  await status(unit, "Checking…");
  assert.equal(await page.evaluate(() => window.responses.length), 2);
  await unit.evaluate((el) => {
    const host = window.ng.getComponent(el);
    host.question = { ...host.question, prompt: "Another measurement?" };
    window.ng.applyChanges(host);
  });
  await unit.getByText("Another measurement?").waitFor();
  await expectClearedAnswer(unit);
  await first.press("Space");
  await status(unit, "Checking…");
  assert.equal(await page.evaluate(() => window.responses.length), 3);
  assert.deepEqual(
    await page.evaluate(() => {
      const [reset, original, current] = window.responses;
      reset.complete(null);
      original.complete({ message: "Expired", marks: [] });
      return [window.resets, current.questionId, current.values, Object.isFrozen(current.values)];
    }),
    [["height"], "height", ["m"], true],
  );
  await page.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  assert.equal(await unit.getByRole("status").textContent(), "Checking…");
  await page.evaluate(() => {
    window.responses[2].complete({ message: "Accepted", marks: [] });
    window.responses[2].complete(null);
  });
  await status(unit, "Accepted");

  const recall = page.locator("mental-recall");
  await recall.evaluate((el) => {
    const card = window.ng.getComponent(el.querySelector("jsy-recall"));
    window.events = [];
    card.revealRequested.subscribe((id) => window.events.push(["open", id]));
    card.resetRequested.subscribe((id) => window.events.push(["close", id]));
  });
  const face = recall.getByRole("button");
  for (const key of ["Space", "Enter", "Space"]) {
    await face.press(key);
    await recall.locator(`button[aria-expanded=${key === "Space"}]:focus`).waitFor();
  }
  const turn = recall.locator(".jsy-answer-card__turn");
  await turn.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished));
  });
  assert.ok(await turn.evaluate((el) => getComputedStyle(el).transform !== "none"));
  await recall.evaluate((el) => {
    const host = window.ng.getComponent(el);
    host.card = { id: "wave", prompt: "Next term", answer: "Private answer" };
    window.ng.applyChanges(host);
  });
  await recall.locator("button[aria-expanded=false]:focus").waitFor();
  assert.equal(await turn.evaluate((el) => getComputedStyle(el).transform), "none");
  assert.doesNotMatch(await face.ariaSnapshot(), /Private answer|Tidal range/);
  assert.deepEqual(await page.evaluate(() => window.events), [
    ["open", "range"],
    ["close", "range"],
    ["open", "range"],
  ]);
}

export async function touchAnswers(page) {
  const card = page.locator("tide-practice jsy-question").last();
  await card.locator("label").last().tap();
  await status(card, "Incorrect. A rises by 2 m.");
  await button(card, "Try again").tap();
  await expectClearedAnswer(card);
  const recall = page.locator("mental-recall");
  await recall.getByRole("button").tap();
  await recall.locator("button[aria-expanded=true]").waitFor();
}
