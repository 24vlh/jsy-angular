import assert from "node:assert/strict";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const focused = (loc) => loc.evaluate((el) => document.activeElement === el);
const data = (scope) =>
  scope.locator("form").evaluate((form) => Object.fromEntries(new FormData(form)));
const saved = (scope) => scope.locator('div[role="status"] span').first().innerText();

async function described(field, message) {
  const ids = await field.evaluate((input) =>
    input
      .getAttribute("aria-describedby")
      .split(" ")
      .map((id) => {
        const node = document.getElementById(id);
        return node && !node.hidden ? node.textContent : null;
      }),
  );
  assert.equal(ids.length, message ? 2 : 1);
  assert.ok(ids[0]);
  assert.equal(await field.getAttribute("aria-invalid"), message ? "true" : null);
  if (message) assert.equal(ids[1], message);
  return ids[0];
}

export async function checkQuantity(page, scope) {
  const field = scope.getByRole("spinbutton", { name: "Water depth (m)" });
  const up = button(scope, "Increase depth");
  const down = button(scope, "Decrease depth");
  const reset = button(scope, "Reset depth");
  const save = button(scope, "Save depth");
  const render = () => page.clock.runFor(80);
  const fill = async (value) => {
    await field.fill(value);
    await render();
  };
  assert.equal(await field.inputValue(), "1.25");
  assert.equal(await saved(scope), "1.25 m");
  for (const step of [up, down])
    assert.equal(await step.getAttribute("aria-controls"), await field.getAttribute("id"));
  await field.press("ArrowUp");
  await render();
  assert.equal(await field.inputValue(), "1.5");
  await up.click();
  await render();
  assert.equal(await field.inputValue(), "1.75");
  await up.press("Enter");
  await render();
  assert.equal(await field.inputValue(), "2");
  assert.ok(await focused(up));
  assert.equal(await up.getAttribute("aria-disabled"), "true");
  await up.press("Space");
  await render();
  assert.equal(await field.inputValue(), "2");
  assert.equal(await scope.locator("[role=status].jsy-sr-only").textContent(), "Water depth (m) 2");
  await down.click();
  await render();
  assert.equal(await field.inputValue(), "1.75");
  await fill("0.25");
  await down.click();
  await render();
  assert.ok(await focused(down));
  assert.equal(await down.getAttribute("aria-disabled"), "true");
  await down.press("Enter");
  await render();
  assert.deepEqual(await data(scope), { depth: "0" });
  await save.click();
  await render();
  assert.equal(await saved(scope), "0 m");
  await fill("");
  await save.click();
  await render();
  assert.ok(await focused(field));
  await described(field, "Enter a depth.");
  await field.press("-");
  await render();
  assert.ok(await field.evaluate((el) => el.validity.badInput));
  await described(field, "Finish entering a number.");
  assert.equal(await saved(scope), "0 m");
  await reset.click();
  await render();
  assert.equal(await field.inputValue(), "0");
  assert.equal(await up.getAttribute("aria-disabled"), "false");
  await fill("0.3");
  await described(field, "Use steps of 0.25 m.");
  await up.press("Enter");
  await render();
  assert.equal(await field.inputValue(), "0.3");
  await fill("-1");
  await described(field, "Enter zero or a positive depth.");

  await button(scope, "Refresh limit").click();
  await render();
  await fill("1.5");
  await described(field);
  await page.clock.fastForward(1400);
  await render();
  assert.ok(await focused(field));
  assert.equal(await field.getAttribute("max"), "1");
  assert.equal(await field.inputValue(), "1.5");
  assert.match(await described(field, "Enter a depth of 1 m or less."), /0 to 1 m/);
  await save.click();
  await render();
  assert.equal(await saved(scope), "0 m");
  await reset.click();
  await render();
  assert.equal(await field.getAttribute("max"), "1");
  assert.equal(await field.inputValue(), "0");
  await fill("1.5");
  await button(scope, "Restore limit").click();
  await render();
  await described(field);
  assert.equal(await field.inputValue(), "1.5");
  await field.press("Enter");
  await render();
  assert.equal(await saved(scope), "1.5 m");
}

export async function checkDateTime(page, scope) {
  const day = scope.getByLabel("Visit date", { exact: true });
  const clock = scope.getByLabel("Arrival time (optional)", { exact: true });
  const reset = button(scope, "Reset visit");
  const save = button(scope, "Save visit");
  const render = () => page.clock.runFor(80);
  const wait = async (ms) => {
    await page.clock.fastForward(ms);
    await render();
  };
  const submit = async () => {
    await save.click();
    await render();
  };
  const hint = await described(day);
  assert.equal(await described(clock), hint);
  assert.equal(await saved(scope), "None yet");
  assert.deepEqual(await data(scope), { date: "2027-06-08", time: "" });
  await submit();
  assert.equal(await save.getAttribute("aria-busy"), "true");
  await wait(500);
  assert.equal(await saved(scope), "2027-06-08 · Time not set");
  assert.equal(await clock.inputValue(), "");
  await clock.press("ArrowUp");
  await render();
  assert.ok(await clock.evaluate((el) => el.validity.badInput));
  await submit();
  assert.ok(await focused(clock));
  assert.equal(await described(clock, "Finish the time or clear it."), hint);
  assert.equal(await described(day), hint);
  await reset.click();
  await render();
  assert.equal(await clock.inputValue(), "");
  await clock.fill("00:00");
  await render();
  await submit();
  await wait(500);
  assert.equal(await saved(scope), "2027-06-08 · 00:00");
  for (const value of ["", "2027-05-31", "2027-07-01"]) {
    await day.fill(value);
    await render();
    await submit();
    assert.ok(await focused(day));
    assert.equal(await described(day, "Enter a complete date in June 2027."), hint);
    assert.equal(await described(clock), hint);
    assert.equal(await saved(scope), "2027-06-08 · 00:00");
  }

  await day.fill("2027-06-12");
  await render();
  await submit();
  await clock.focus();
  await wait(2000);
  assert.ok(await focused(clock));
  await described(day, "12 June is full. Choose another day.");
  await described(clock);
  await submit();
  await day.fill("2027-06-14");
  await render();
  await submit();
  await wait(520);
  assert.equal(await saved(scope), "2027-06-14 · 00:00");
  await wait(1800);
  await described(day);
  assert.equal(await saved(scope), "2027-06-14 · 00:00");

  // A replaced clock part invalidates the response even if typed back to the same value.
  await day.fill("2027-06-15");
  await render();
  await submit();
  await clock.fill("15:30");
  await render();
  await clock.fill("00:00");
  await render();
  await wait(550);
  assert.equal(await saved(scope), "2027-06-14 · 00:00");
  await clock.fill("15:30");
  await render();
  await submit();
  await reset.click();
  await wait(600);
  assert.deepEqual(await data(scope), { date: "2027-06-14", time: "00:00" });
  assert.equal(await saved(scope), "2027-06-14 · 00:00");
  await clock.fill("");
  await render();
  await submit();
  await wait(550);
  assert.equal(await saved(scope), "2027-06-14 · Time not set");
}
