import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const mark = (root, name) => root.getByRole("checkbox", { name, exact: true });
const rows = (root) => root.locator(".jsy-outcomes > li");
const row = (root, name) =>
  rows(root).filter({ has: root.page().locator("summary").getByText(name, { exact: true }) });
const focused = (element) => element.evaluate((el) => el === document.activeElement);
const retry = (root) => button(root, "Review retry");
const dialog = (root) => root.getByRole("dialog", { name: "Review retry" });
const wind = "Wind log";
const visibility = "Visibility log";

export async function checkOutcomes(page, root) {
  const view = root.locator(".jsy-outcomes");
  const history = root.getByRole("combobox", { name: "Attempt" });
  const source = row(root, "Tide log");
  const b = row(root, wind);
  const c = row(root, visibility);
  const inspect = button(root, "Inspect Wind log");
  const choose = mark(root, "Retry Wind log");
  assert.equal(await view.getAttribute("aria-label"), "Harbour archive · Attempt 1");
  assert.deepEqual(await rows(root).locator("summary").allTextContents(), [
    "Tide log",
    wind,
    visibility,
  ]);
  assert.equal(await b.locator("progress").getAttribute("value"), null);
  assert.equal(await view.getByRole("checkbox").count(), 1);
  assert.equal(await source.locator("input,button").count(), 0);
  await b.locator("summary").press("Enter");
  await b.getByText(/connection closed/).waitFor();
  await mark(root, "Simulate one unrelated reply").check();
  await inspect.click();
  await b.getByText("Checking", { exact: true }).waitFor();
  await b.getByText(/Unrelated reply ignored/).waitFor();
  assert.ok(await focused(b.locator("summary")));
  assert.ok(await b.locator("details").evaluate((el) => el.open));
  assert.equal(await choose.count(), 0);
  assert.equal(await b.locator("progress").getAttribute("value"), null);
  assert.equal(await c.locator(".jsy-status").innerText(), "Failed");
  await inspect.press("Enter");
  await choose.waitFor();
  await choose.check();
  await retry(root).press("Enter");
  const d = dialog(root);
  await d.waitFor();
  assert.match(await d.innerText(), /Harbour archive · Wind log/);
  assert.doesNotMatch(await d.innerText(), /Visibility|Tide log/);
  await page.keyboard.press("Escape");
  await d.waitFor({ state: "hidden" });
  assert.ok(await focused(b.locator("summary")));
  assert.ok(await choose.isChecked());
  await retry(root).click();
  await button(d, "Retry selected").click();
  await b.getByText("Copying", { exact: true }).waitFor();
  assert.equal(await history.inputValue(), "2");
  assert.equal(
    await history.locator("option:checked").innerText(),
    "Attempt 2 · Retry of attempt 1",
  );
  assert.equal(await rows(root).count(), 1);
  assert.ok(await focused(b.locator("summary")));
  assert.equal(await b.locator("details").evaluate((el) => el.open), false);
  await b.getByText("Copied", { exact: true }).waitFor();
  assert.equal(await b.locator("progress").getAttribute("value"), "1");
  assert.equal(await button(root, "Accept Wind log").count(), 0);
  await button(root, "Hide results").click();
  await view.waitFor({ state: "hidden" });
  await b.locator(".jsy-status").filter({ hasText: "Verified" }).waitFor({ state: "attached" });
  await button(root, "Show results").click();
  await b.getByText("Verified", { exact: true }).waitFor();
  assert.equal(await b.locator("progress").getAttribute("value"), "2");
  await button(root, "Accept Wind log").click();
  await b.getByText("Accepted", { exact: true }).waitFor();
  assert.ok(await focused(b.locator("summary")));
  await history.selectOption("1");
  await b.getByText("Retried in attempt 2.").waitFor();
  assert.equal(await source.locator(".jsy-status").innerText(), "Accepted");
  assert.equal(await b.locator(".jsy-status").innerText(), "Failed");
  assert.equal(await b.locator("input,button").count(), 0);
  const remaining = mark(root, "Retry Visibility log");
  await remaining.check();
  await retry(root).waitFor();
  await history.selectOption("2");
  await b.getByText("Accepted", { exact: true }).waitFor();
  await history.selectOption("1");
  await remaining.waitFor();
  assert.ok(!(await remaining.isChecked()));
  assert.equal(await retry(root).count(), 0);
}

export async function checkOutcomeEvents(root) {
  const control = root.locator("jsy-outcomes");
  await control.evaluate((el) => {
    const ctrl = window.ng.getComponent(el);
    el.calls = [];
    for (const name of ["inspectRequested", "acknowledgeRequested", "retryRequested"])
      ctrl[name].subscribe((request) => el.calls.push([name, request]));
  });
  const calls = () => control.evaluate((el) => el.calls);
  const twice = (locator) =>
    locator.evaluate((el) => {
      el.click();
      el.click();
    });
  await twice(button(root, "Inspect Wind log"));
  const choose = mark(root, "Retry Wind log");
  await choose.check();
  await mark(root, "Retry Visibility log").check();
  await retry(root).click();
  const d = dialog(root);
  await d.waitFor();
  assert.deepEqual(await d.locator(".jsy-comparison__field").allTextContents(), [wind, visibility]);
  await twice(button(d, "Retry selected"));
  const accept = button(root, "Accept Wind log");
  await button(root, "Accept Visibility log").waitFor();
  await twice(accept);
  await row(root, wind).getByText("Accepted", { exact: true }).waitFor();
  const first = { target: "Harbour archive", attemptId: "1" };
  assert.deepEqual(await calls(), [
    ["inspectRequested", { ...first, revision: 1, itemId: "wind", stageId: "unknown" }],
    ["retryRequested", { ...first, revision: 3, ids: ["wind", "visibility"] }],
    [
      "acknowledgeRequested",
      { ...first, attemptId: "2", revision: 8, itemId: "wind", stageId: "verified" },
    ],
  ]);
  assert.equal(await row(root, visibility).locator(".jsy-status").innerText(), "Verified");
  await root.getByRole("combobox", { name: "Attempt" }).selectOption("1");
  await root.getByRole("status").filter({ hasText: "2 failed" }).waitFor();
  assert.equal(await control.locator("input").count(), 0);
}

export async function touchOutcomes(root) {
  const c = row(root, visibility);
  await c.locator("summary").tap();
  const toggle = mark(root, "Retry Visibility log");
  await toggle.tap();
  await retry(root).tap();
  const d = dialog(root);
  await d.waitFor();
  assert.ok(
    await d.evaluate(
      (el) =>
        el.scrollWidth === el.clientWidth &&
        el.querySelector("form").scrollWidth <= el.querySelector("form").clientWidth,
    ),
  );
  await button(d, "Cancel").tap();
  await d.waitFor({ state: "hidden" });
  assert.ok(await focused(c.locator("summary")));
  await toggle.tap();
  await retry(root).waitFor({ state: "hidden" });
}
