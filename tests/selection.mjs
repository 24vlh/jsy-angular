import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const check = (root, name) => root.getByRole("checkbox", { name, exact: true });
const focused = (control) => control.evaluate((node) => node === document.activeElement);

export async function checkSelectionEvents(records) {
  const component = records.locator("jsy-scoped-selection");
  await component.evaluate((node) => {
    const control = window.ng.getComponent(node);
    window.requests = [];
    for (const key of [
      "toggleRequested",
      "inspectRequested",
      "selectVisibleRequested",
      "clearHiddenRequested",
    ]) {
      control[key].subscribe((event) => window.requests.push([key, event]));
    }
  });
  const status = records.locator("span[role=status]");
  await check(records, "Select Basin log B24").press("Space");
  await status.getByText(/1 selected/).waitFor();
  await button(records, "Inspect Pier survey P08").click();
  await records.locator(".jsy-notice strong").getByText(/P08/).waitFor();
  await records.getByRole("searchbox").fill("Pier");
  await status.getByText(/1 shown/).waitFor();
  await button(records, "Select visible").click();
  await status.getByText(/2 selected/).waitFor();
  const scope = () =>
    component.evaluate((node) => {
      const control = window.ng.getComponent(node);
      return [control.counts(), control.hiddenIds()];
    });
  assert.deepEqual(await scope(), [
    { visible: 1, checked: 2, hidden: 1, visibleChecked: 1 },
    ["B24"],
  ]);
  await button(records, "Clear hidden").click();
  await status.getByText(/0 hidden/).waitFor();
  await records.getByRole("searchbox").fill("");
  await status.getByText(/4 shown/).waitFor();
  await button(records, "Select visible").click();
  await status.getByText(/3 selected/).waitFor();
  assert.deepEqual(await component.evaluate(() => window.requests), [
    ["toggleRequested", { revision: 0, id: "B24" }],
    ["inspectRequested", { revision: 1, id: "P08" }],
    ["selectVisibleRequested", { revision: 3, ids: ["P08"] }],
    ["clearHiddenRequested", { revision: 4, ids: ["B24"] }],
    ["selectVisibleRequested", { revision: 6, ids: ["B12", "B24", "P08"] }],
  ]);
}

export async function checkSelection(page, scope) {
  const render = () => page.clock.runFor(80);
  const finish = async () => {
    await page.clock.fastForward(2300);
    await render();
  };
  const press = async (control, key = "Enter") => {
    await control.press(key);
    await render();
  };
  const find = (name) => button(scope, name);
  const search = scope.getByRole("searchbox", { name: "Find records" });
  const filter = async (value) => {
    await search.fill(value);
    await render();
  };
  const status = scope.locator("span[role=status]").filter({ hasText: "shown" });
  const message = scope.locator("small[role=status]");
  const inspector = scope.locator(".jsy-notice");
  const current = scope.locator(".jsy-collection [aria-current=true]");
  const b12 = check(scope, "Select Basin log B12");
  const b24 = check(scope, "Select Basin log B24");
  const pier = check(scope, "Select Pier survey P08");
  const reef = find("Inspect Reef survey R19");
  const review = find("Review selected");
  const visible = find("Select visible");
  const clear = find("Clear hidden");
  const back = find("Return to list");
  const refresh = find("Refresh records");
  const dialog = scope.getByRole("dialog", { name: "Review selected records" });

  assert.ok(await review.isDisabled());
  assert.ok(await clear.isDisabled());
  assert.ok(await check(scope, "Select Reef survey R19 (view only)").isDisabled());
  await press(b24, "Space");
  assert.ok(await b24.isChecked());
  assert.match(await current.textContent(), /B12/);
  const inspectPier = find("Inspect Pier survey P08");
  await press(inspectPier);
  assert.ok(await focused(inspectPier));
  assert.equal(
    await inspectPier.getAttribute("aria-controls"),
    await inspector.evaluate((node) => node.closest("[id]").id),
  );
  assert.ok(!(await pier.isChecked()));
  await filter("Pier");
  assert.equal(await status.innerText(), "1 shown · 1 selected · 1 hidden by filter");
  assert.match(await inspector.innerText(), /P08/);
  await press(review);
  assert.ok(await focused(dialog.locator("h3")));
  assert.match(await dialog.innerText(), /Coast · 1 selected · 1 hidden by filter/);
  assert.equal(await dialog.locator("li").count(), 1);
  assert.match(await dialog.locator("li").innerText(), /Basin log · B24\s+Hidden by filter/);
  await press(dialog.locator("h3"), "Escape");
  assert.ok(await focused(review));
  await press(visible);
  assert.ok(await pier.isChecked());
  assert.ok(await visible.isDisabled());
  await press(review);
  assert.equal(await dialog.locator("li").count(), 2);
  assert.equal(await dialog.locator("li strong").count(), 1);
  await press(find("Close review"));
  assert.ok(await focused(review));
  await press(clear);
  assert.equal(await status.innerText(), "1 shown · 1 selected · 0 hidden by filter");
  assert.ok(await pier.isChecked());
  await press(back);
  assert.ok(await focused(inspectPier));
  await filter("missing");
  assert.ok(await scope.getByText("No matching records.").isVisible());
  assert.ok(await visible.isDisabled());
  assert.equal(await current.count(), 0);
  assert.match(await inspector.innerText(), /Hidden by filter/);
  await press(back);
  assert.ok(await focused(search));
  await press(clear);
  await filter("");
  assert.ok(!(await b24.isChecked()));
  assert.ok(await review.isDisabled());
  await press(reef);
  assert.match(await inspector.innerText(), /R19/);

  await press(b12, "Space");
  await press(b24, "Space");
  await press(find("Inspect Basin log B24"));
  await press(refresh);
  assert.ok(await review.isDisabled());
  await press(b12, "Space");
  assert.ok(await b12.isChecked());
  assert.match(await message.innerText(), /Selection unchanged/);
  await press(pier, "Space");
  assert.ok(!(await pier.isChecked()));
  assert.match(await status.innerText(), /2 selected/);
  await b12.focus();
  await finish();
  assert.ok(await focused(b12));
  assert.ok(await b12.isChecked());
  assert.equal(await b24.count(), 0);
  assert.match(await inspector.innerText(), /B12/);
  assert.match(await message.innerText(), /B24 merged into B12/);
  await press(review);
  assert.equal(await dialog.locator("li").count(), 1);
  assert.match(await dialog.locator("li").innerText(), /B12/);
  await press(find("Close review"));

  await press(check(scope, "Select Cove log C31"), "Space");
  const cove = find("Inspect Cove log C31");
  await press(cove);
  await press(refresh);
  await cove.focus();
  await finish();
  assert.ok(await focused(find("Inspect Pier survey P08")));
  assert.equal(await current.count(), 0);
  assert.match(await inspector.innerText(), /Choose a record/);
  assert.match(await message.innerText(), /C31 left/);
  assert.equal(await status.innerText(), "4 shown · 1 selected · 0 hidden by filter");

  await press(visible);
  assert.equal(await status.innerText(), "4 shown · 3 selected · 0 hidden by filter");
  await press(refresh);
  await filter("Basin");
  const archive = scope.getByRole("combobox", { name: "Archive" });
  await archive.focus();
  await archive.selectOption("River");
  await render();
  await press(check(scope, "Select Mill log M03"), "Space");
  await search.focus();
  await finish();
  assert.ok(await focused(search));
  assert.equal(await search.inputValue(), "");
  assert.match(await inspector.innerText(), /R04/);
  assert.equal(await status.innerText(), "3 shown · 1 selected · 0 hidden by filter");
  const mill = check(scope, "Select Mill log M03");
  assert.ok(await mill.isChecked());
  await press(refresh);
  await mill.focus();
  await mill.blur();
  await render();
  await finish();
  assert.ok(await page.evaluate(() => document.activeElement === document.body));
  assert.equal(await status.innerText(), "2 shown · 1 selected · 0 hidden by filter");
}
