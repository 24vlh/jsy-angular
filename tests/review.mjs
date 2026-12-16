import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const focused = (loc) => loc.evaluate((el) => el === document.activeElement);
const field = (dialog) => dialog.getByRole("textbox", { name: "Type Harbour to confirm" });
const review = (root) => button(root, "Review change");
const submit = (root) => button(root, "Apply schedule");
const modal = (root) => root.getByRole("dialog", { name: "Review report delivery" });
const stale = (root) => root.getByRole("alert").filter({ hasText: "out of date" });

async function ready(root) {
  const d = modal(root);
  await review(root).press("Enter");
  await d.waitFor();
  assert.ok(await focused(d.getByRole("heading")));
  assert.match(await d.innerText(), /Harbour · Tide, wind and visibility reports/);
  assert.match(await d.innerText(), /Report editor · Revision 7/);
  const input = field(d);
  assert.equal(await input.inputValue(), "");
  await input.fill("harbour");
  assert.ok(await submit(d).isDisabled());
  await input.fill("Harbour");
  await d.locator("button[type=submit]:enabled").waitFor();
  return d;
}

export async function checkReview(page, root) {
  const scenario = root.getByRole("combobox", { name: "Simulation", exact: true });
  const verified = root.locator(".jsy-comparison:visible dd").first();
  const inspect = button(root, "Inspect attempt");
  const d = modal(root);
  assert.equal(await verified.textContent(), "Weekly");
  for (const change of ["workspace", "account", "access", "revision"]) {
    await ready(root);
    const context = d.getByRole("combobox");
    await context.focus();
    await context.selectOption(change);
    await stale(d).waitFor();
    assert.ok(await focused(context));
    assert.match(await d.innerText(), /Harbour · Tide/);
    await context.selectOption("original");
    assert.ok(await submit(d).isDisabled());
    assert.equal(await field(d).count(), 0);
    await d.locator("form").evaluate((form) => form.requestSubmit());
    await stale(d).waitFor();
    await page.keyboard.press("Escape");
    await d.waitFor({ state: "hidden" });
    assert.ok(await focused(review(root)));
  }
  await scenario.selectOption("offline");
  await review(root).click();
  await d.getByRole("alert").filter({ hasText: "archive is offline" }).waitFor();
  assert.ok(await submit(d).isDisabled());
  await button(d, "Cancel").click();
  await d.waitFor({ state: "hidden" });
  await scenario.selectOption("rejected");
  await ready(root);
  await field(d).press("Enter");
  await root.getByText(/R-1 · Change rejected/).waitFor();
  assert.equal(await verified.textContent(), "Weekly");
  await scenario.selectOption("lost");
  await ready(root);
  await submit(d).click();
  await root.getByText(/R-2 · Applying schedule/).waitFor();
  assert.ok(await scenario.isDisabled());
  assert.ok(await inspect.isDisabled());
  assert.ok(await focused(inspect));
  await root.getByText(/Harbour · R-2 · No reply/).waitFor();
  assert.equal(await verified.textContent(), "Weekly");
  assert.equal(await review(root).count(), 0);
  await inspect.press("Enter");
  await root.getByText("Checking R-2…").waitFor();
  assert.ok(await inspect.isDisabled());
  await root.getByText(/Harbour · R-2 · Daily delivery verified/).waitFor();
  assert.equal(await verified.textContent(), "Daily");
  assert.ok(await focused(review(root)));
  await scenario.selectOption("normal");
  await review(root).click();
  await d.getByText("Report editor · Revision 8").waitFor();
  await field(d).fill("Harbour");
  await submit(d).click();
  await root.getByText(/R-3 · Weekly delivery verified/).waitFor();
  assert.equal(await verified.textContent(), "Weekly");
}

export async function checkReviewEvents(page, root) {
  const host = root.locator("jsy-review");
  const d = modal(root);
  const appPatch = (patch) =>
    root.evaluate((el, patch) => {
      const app = window.ng.getComponent(el);
      app.view.update((v) => ({ ...v, snapshot: { ...v.snapshot, ...patch } }));
    }, patch);
  const calls = () => host.evaluate((el) => el.calls);
  await host.evaluate((el) => {
    const ctrl = window.ng.getComponent(el);
    el.calls = [];
    ctrl.confirmRequested.subscribe((id) => el.calls.push(["confirm", id]));
    ctrl.cancelRequested.subscribe(() => el.calls.push(["cancel"]));
    ctrl.inspectRequested.subscribe((id) => el.calls.push(["inspect", id]));
  });
  await ready(root);
  await appPatch({ consequences: ["New delivery address"] });
  await stale(d).waitFor();
  assert.ok(await focused(stale(d)));
  assert.ok(await submit(d).isDisabled());
  await button(d, "Cancel").click();
  await d.waitFor({ state: "hidden" });

  await page.clock.install();
  await appPatch({ expiresAt: await page.evaluate(() => Date.now() + 60000) });
  await ready(root);
  await page.clock.fastForward(61000);
  await d.getByText("The review expired. Cancel and request a new review.").waitFor();
  assert.ok(await focused(d.getByRole("alert")));
  assert.equal(await field(d).count(), 0);
  assert.ok(await submit(d).isDisabled());
  await button(d, "Cancel").click();
  await d.waitFor({ state: "hidden" });

  await appPatch({ expiresAt: undefined, allowed: false });
  await review(root).click();
  await d.getByText(/no longer have permission/).waitFor();
  assert.ok(await submit(d).isDisabled());
  await button(d, "Cancel").click();
  await d.waitFor({ state: "hidden" });
  await root.getByRole("combobox", { name: "Simulation", exact: true }).selectOption("lost");
  await appPatch({ phrase: undefined });
  await review(root).click();
  await d.locator("button[type=submit]:enabled").waitFor();
  assert.equal(await d.getByRole("textbox").count(), 0);
  await d.locator("form").evaluate((form) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await root.getByText(/R-1 · No reply/).waitFor();
  await button(root, "Inspect attempt").evaluate((el) => {
    el.click();
    el.click();
  });
  await root.getByText(/R-1 · Daily delivery verified/).waitFor();
  assert.deepEqual(await calls(), [
    ["cancel"],
    ["cancel"],
    ["cancel"],
    ["confirm", 2],
    ["inspect", "R-1"],
  ]);
  await appPatch({ reviewId: 2 });
  await host.locator('[aria-disabled="true"]').waitFor();
  await review(root).evaluate((el) => el.click());
  assert.equal(await d.count(), 0);
}

export async function touchReview(root) {
  const d = modal(root);
  await review(root).tap();
  await field(d).fill("Harbour");
  await d.locator("button[type=submit]:enabled").waitFor();
  await d.locator("form").evaluate((form) => {
    form.scrollTop = form.scrollHeight;
  });
  assert.ok(
    await d.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth &&
        el.querySelector("form").scrollWidth <= el.querySelector("form").clientWidth,
    ),
  );
  await button(d, "Cancel").tap();
  await d.waitFor({ state: "hidden" });
  assert.ok(await focused(review(root)));
}
