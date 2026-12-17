import assert from "node:assert/strict";

const focused = (locator) => locator.evaluate((el) => el === document.activeElement);
const button = (root, name) => root.getByRole("button", { name, exact: true });

export async function checkGuideRequests(plan) {
  // Probe the installed controller independently of the example's submit handler.
  const form = plan.locator("form");
  assert.deepEqual(
    await form.evaluate((node) => {
      const guide = window.ng.getComponent(node);
      const events = [];
      guide.stepRequested.subscribe((id) => events.push(id));
      guide.reviewRequested.subscribe(() => events.push("review"));
      guide.requestStep("unlisted");
      guide.requestStep("review");
      guide.requestReview();
      return events;
    }),
    [],
  );
  await plan.getByLabel("Destination").selectOption("This device");
  await button(plan, "Review plan").waitFor();
  assert.deepEqual(
    await form.evaluate((node) => {
      const guide = window.ng.getComponent(node);
      const calls = [];
      const tickets = [];
      guide.reviewRequested.subscribe((ticket) => tickets.push(ticket));
      guide.cancelRequested.subscribe(() => calls.push("cancel"));
      guide.requestReview();
      guide.requestReview();
      guide.cancel();
      guide.cancel();
      guide.requestReview();
      return [
        tickets.length,
        calls,
        guide.finishReview(tickets[0]),
        guide.pending(),
        guide.finishReview({ ...tickets[1] }),
        guide.finishReview(tickets[1]),
        guide.finishReview(tickets[1]),
        guide.pending(),
      ];
    }),
    [2, ["cancel"], false, true, false, true, false, false],
  );
}

async function invalid(field, message) {
  assert.ok(await focused(field));
  assert.equal(await field.getAttribute("aria-invalid"), "true");
  const description = await field.evaluate((el) =>
    el
      .getAttribute("aria-describedby")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent)
      .join(" "),
  );
  assert.match(description, message);
}

export async function checkGuidedForm(page, scope) {
  const form = scope.getByRole("form", { name: "Report plan" });
  const title = form.getByLabel("Report name");
  const target = form.getByLabel("Destination");
  const folder = form.getByLabel("Team folder", { exact: true });
  const map = form.getByLabel("Map");
  const chart = form.getByLabel("Chart");
  const source = scope.getByLabel("Plan JSON");
  const step = form.locator('[aria-current="step"]');
  const render = () => page.clock.runFor(80);
  const wait = async (ms) => {
    await page.clock.fastForward(ms);
    await render();
  };
  const act = async (name) => {
    await button(scope, name).click();
    await render();
  };
  const change = async (name) => {
    await title.fill(name);
    await render();
  };
  const choose = async (field, value) => {
    await field.focus();
    await field.selectOption(value);
    await render();
  };
  const at = async (label, heading) => {
    assert.ok((await step.textContent()).includes(label));
    assert.ok(await focused(form.getByRole("heading", { name: heading })), heading);
    assert.equal(await form.getByRole("heading").count(), 1);
  };
  const review = async () => {
    await act("Review plan");
    assert.equal(await button(form, "Review plan").getAttribute("aria-busy"), "true");
  };
  const openImport = async () => {
    await scope.getByText("Import a plan", { exact: true }).click();
    await render();
  };

  assert.equal(await form.getByRole("listitem").count(), 3);
  assert.ok(await map.isChecked());
  await act("Continue");
  await invalid(title, /Enter a report name/);
  await change("Harbour notes");
  await chart.check();
  await render();
  await title.press("Enter");
  await render();
  await at("Folder", "Choose a team folder");
  await act("Review plan");
  await invalid(folder, /Choose a team folder/);
  await choose(folder, "South desk");
  await review();
  await wait(1200);
  await at("Review", "Review your plan");
  assert.match(await form.innerText(), /Harbour notes · Team folder · South desk · Map, Chart/);
  await act("Edit folder");
  await at("Folder", "Choose a team folder");
  assert.equal(await folder.inputValue(), "South desk");
  await review();
  await act("Cancel check");
  assert.ok(await focused(button(form, "Review plan")));
  await wait(1200);
  assert.match(await form.innerText(), /Check cancelled/);
  await review();
  await act("Back");
  await at("Details", "Report details");
  await choose(target, "This device");
  assert.equal(await form.getByRole("listitem").count(), 2);
  assert.ok(await chart.isChecked());
  await wait(1200);
  assert.ok(await focused(target));
  assert.equal(await form.evaluate((node) => new FormData(node).has("folder")), false);
  await review();
  await wait(1250);
  await at("Review", "Review your plan");
  assert.doesNotMatch(await form.innerText(), /South desk|Edit folder/);
  await act("Edit details");
  await at("Details", "Report details");
  await change("Tide log");
  await review();
  await wait(2400);
  await invalid(title, /Tide log is in use/);
  await review();
  await change("Morning watch");
  await review();
  await wait(1250);
  await at("Review", "Review your plan");
  await wait(1400);
  assert.equal(await form.getByRole("alert").count(), 0);
  await act("Save plan");
  await at("Saved", "Plan saved");
  assert.match(await form.innerText(), /Morning watch · This device · Map, Chart/);
  await act("Edit plan");
  await change("Tide log");
  await review();
  await openImport();
  const original = JSON.parse(await source.inputValue());
  assert.deepEqual(original.extras, []);
  await act("Import plan");
  assert.ok(await focused(title));
  await wait(2350);
  assert.equal(await title.inputValue(), "Sunrise survey");
  assert.equal(await target.inputValue(), "Team folder");
  assert.ok(!(await map.isChecked()) && !(await chart.isChecked()));
  assert.match(await form.innerText(), /Last saved.*Morning watch/);
  assert.equal(await form.getByRole("alert").count(), 0);
  await act("Continue");
  assert.equal(await folder.inputValue(), "North desk");
  await openImport();
  for (const [value, message] of [
    ["{", /JSON syntax/],
    [JSON.stringify({ ...original, version: 2, name: "Ignored" }), /version 1/],
    [JSON.stringify({ ...original, destination: "Archive" }), /Choose Team folder/],
    [JSON.stringify({ ...original, extras: ["Map", "Map"] }), /once each/],
  ]) {
    await source.fill(value);
    await render();
    await act("Import plan");
    await invalid(source, message);
    assert.equal(await folder.inputValue(), "North desk");
    assert.match(await form.innerText(), /Sunrise survey · No extras/);
  }
  await openImport();
  await review();
  await wait(1300);
  assert.match(await form.innerText(), /Sunrise survey · Team folder · North desk · No extras/);
  await act("Edit details");
  await change("Tide log");
  await act("Continue");
  await review();
  await wait(2400);
  await invalid(title, /Tide log is in use/);
  await change("New report");
  await act("Continue");
  assert.equal(await folder.inputValue(), "North desk");
  await review();
  const outside = scope.getByRole("button", { name: /^Code for / });
  await outside.focus();
  await wait(1300);
  assert.ok(await focused(outside));
  assert.match(await form.innerText(), /New report · Team folder · North desk · No extras/);
  await act("Restore saved plan");
  await at("Saved", "Plan saved");
  assert.match(await form.innerText(), /Morning watch · This device · Map, Chart/);
  await act("Edit plan");
  assert.equal(await title.inputValue(), "Morning watch");
  assert.equal(await target.inputValue(), "This device");
  assert.ok((await map.isChecked()) && (await chart.isChecked()));
  await choose(target, "Team folder");
  await act("Continue");
  assert.equal(await folder.inputValue(), "");
}
