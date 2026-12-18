import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const bar = (root) => root.getByRole("separator", { name: "List width" });
const slider = (root) => root.getByRole("slider", { name: "List width" });
const active = (root) => root.locator('.jsy-workspace__item[aria-current="true"]');
const focused = (control) => control.evaluate((node) => node === document.activeElement);

async function expectSize(root, size) {
  await root.locator(`[role="separator"][aria-valuenow="${size}"]`).waitFor();
  assert.equal(await bar(root).getAttribute("aria-valuetext"), `${size}%`);
  assert.equal(await slider(root).inputValue(), String(size));
  assert.equal(await slider(root).getAttribute("aria-valuetext"), `${size}%`);
  const actual = await root
    .locator(".jsy-workspace__panes")
    .evaluate(
      (panes) =>
        (100 * panes.firstElementChild.getBoundingClientRect().width) /
        panes.getBoundingClientRect().width,
    );
  assert.ok(Math.abs(actual - size) < 0.1, `Expected ${size}%, got ${actual}%`);
}

async function startDrag(page, root, percent) {
  const grip = bar(root);
  await grip.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const rect = await grip.boundingBox();
  const panes = await root.locator(".jsy-workspace__panes").boundingBox();
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + (percent * panes.width) / 100, y, { steps: 3 });
}

export async function checkWorkspace(page, root) {
  const divider = bar(root);
  const range = slider(root);
  const list = root.getByRole("region", { name: "Coast records" });
  const detail = root.getByRole("region", { name: "Record details" });
  const pier = detail.getByRole("heading", { name: "Pier survey · P08" });
  const hide = button(root, "Hide list");
  const show = button(root, "Show list");
  const { sidebar } = JSON.parse(
    await readFile("projects/docs/node_modules/@24vlh/jsy-css/icons/core.json", "utf8"),
  );
  async function checkSidebar(control) {
    const svg = control.locator('svg.jsy-icon--workstation[aria-hidden="true"]');
    assert.equal(await svg.locator("path:first-child").getAttribute("d"), sidebar.d);
    assert.equal(await svg.locator("path.jsy-icon__surface").getAttribute("d"), sidebar.surface);
  }
  await checkSidebar(hide);
  const back = button(root, "Back to list");
  const desktop = page.viewportSize();
  const phone = { width: 390, height: 844 };
  await expectSize(root, 36);
  for (const control of [divider, range, hide])
    assert.equal(await control.getAttribute("aria-controls"), await list.getAttribute("id"));
  assert.equal(await divider.getAttribute("aria-orientation"), "vertical");
  assert.equal(await divider.getAttribute("aria-valuemin"), "28");
  assert.equal(await divider.getAttribute("aria-valuemax"), "60");

  await list.getByText("Pier survey").click();
  await pier.waitFor();
  await root.locator("h3:focus").waitFor();
  assert.match(await detail.innerText(), /East gauge/);
  assert.match(await active(root).innerText(), /P08/);
  await back.press("Enter");
  await root.locator(".jsy-workspace__item:focus").waitFor();
  assert.ok(await focused(active(root)));

  await divider.press("ArrowRight");
  await expectSize(root, 38);
  await divider.press("End");
  await divider.press("ArrowRight");
  await expectSize(root, 60);
  await divider.press("Home");
  await divider.press("ArrowLeft");
  await expectSize(root, 28);
  await divider.press("Enter");
  await expectSize(root, 36);
  await range.press("ArrowRight");
  await expectSize(root, 37);
  await range.tap({ position: { x: 5, y: 12 } });
  await expectSize(root, 28);
  await button(root, "Reset width").click();
  await expectSize(root, 36);

  await startDrag(page, root, 11);
  await expectSize(root, 47);
  await page.keyboard.press("Escape");
  await expectSize(root, 36);
  await page.mouse.up();
  await startDrag(page, root, 10);
  await expectSize(root, 46);
  await page.mouse.up();
  await expectSize(root, 46);
  await hide.click();
  await show.waitFor();
  await checkSidebar(show);
  assert.equal(await show.getAttribute("aria-expanded"), "false");
  assert.ok(await list.isHidden());
  assert.ok(await divider.isHidden());
  assert.ok(await range.isHidden());
  assert.ok(await pier.isVisible());
  assert.ok(await back.isVisible());
  const pane = await detail.boundingBox();
  const whole = await root.locator(".jsy-workspace").boundingBox();
  assert.ok(Math.abs(pane.width - whole.width) < 1);
  await back.press("Enter");
  await expectSize(root, 46);
  await root.locator(".jsy-workspace__item:focus").waitFor();
  assert.ok(await focused(active(root)));
  await hide.click();
  await show.press("Enter");
  await expectSize(root, 46);
  assert.ok(await focused(hide));

  await divider.press("ArrowLeft");
  await expectSize(root, 44);
  await page.setViewportSize(phone);
  await divider.waitFor({ state: "hidden" });
  await root.locator("h3:focus").waitFor();
  assert.ok(await focused(pier));
  assert.ok(await range.isHidden());
  const upper = await list.boundingBox();
  assert.ok((await detail.boundingBox()).y >= upper.y + upper.height);
  await back.tap();
  await root.locator(".jsy-workspace__item:focus").waitFor();
  assert.ok(await focused(active(root)));
  await page.setViewportSize(desktop);
  await expectSize(root, 44);
  assert.ok(await pier.isVisible());
  assert.ok(await focused(active(root)));

  await startDrag(page, root, -8);
  await expectSize(root, 36);
  await page.setViewportSize(phone);
  await divider.waitFor({ state: "hidden" });
  await page.mouse.up();
  await page.setViewportSize(desktop);
  await expectSize(root, 44);
  await divider.dblclick();
  await expectSize(root, 36);
  await root.evaluate((el) => {
    el.dir = "rtl";
  });
  await divider.press("ArrowLeft");
  await expectSize(root, 38);
  await startDrag(page, root, -9);
  await page.mouse.up();
  await expectSize(root, 47);
  await root.evaluate((el) => el.removeAttribute("dir"));
  await range.focus();
  await page.setViewportSize(phone);
  await root.locator("h3:focus").waitFor();
  await page.setViewportSize(desktop);
  await expectSize(root, 47);
  assert.ok(await pier.isVisible());
}

export async function checkWorkspaceEvents(page, workspace) {
  const events = () => workspace.evaluate(() => window.workspaceEvents);
  await workspace.evaluate((element) => {
    const component = window.ng.getComponent(element);
    window.workspaceEvents = [];
    for (const key of ["sizeChanged", "resetRequested", "collapseRequested"])
      component[key].subscribe((value) => window.workspaceEvents.push([key, value ?? null]));
    element.addEventListener("pointerdown", (event) => {
      window.pointer = event.pointerId;
    });
  });
  // Deliver the entire key sequence before Angular gets a render opportunity.
  await bar(workspace).evaluate((element) => {
    for (const key of ["End", "ArrowRight", "Home", "ArrowLeft", "ArrowRight", "ArrowRight"])
      element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
  assert.deepEqual(
    await events(),
    [60, 28, 30, 32].map((value) => ["sizeChanged", value]),
  );
  await expectSize(workspace, 32);
  await bar(workspace).press("Enter");
  await expectSize(workspace, 36);
  await workspace.evaluate(() => {
    window.workspaceEvents.length = 0;
  });

  await startDrag(page, workspace, 12);
  await expectSize(workspace, 48);
  assert.deepEqual(await events(), []);
  const divider = bar(workspace);
  assert.ok(await divider.evaluate((el) => el.hasPointerCapture(window.pointer)));
  await divider.evaluate((el) =>
    el.dispatchEvent(new PointerEvent("pointercancel", { pointerId: window.pointer })),
  );
  await expectSize(workspace, 36);
  assert.ok(!(await divider.evaluate((el) => el.hasPointerCapture(window.pointer))));
  await page.mouse.up();
  assert.deepEqual(await events(), []);

  // A second list can have identical bounds and the same preferred width.
  await startDrag(page, workspace, 7);
  await expectSize(workspace, 43);
  await workspace.evaluate((el) => window.ng.getOwningComponent(el).listId.set("another-list"));
  await workspace.locator("#another-list").waitFor();
  await expectSize(workspace, 36);
  assert.equal(await divider.getAttribute("aria-controls"), "another-list");
  await page.mouse.up();
  assert.deepEqual(await events(), []);

  await startDrag(page, workspace, 9);
  await expectSize(workspace, 45);
  await workspace.evaluate((el) => window.ng.getOwningComponent(el).width.set(41));
  await expectSize(workspace, 41);
  await page.mouse.up();
  assert.deepEqual(await events(), []);
  await startDrag(page, workspace, 8);
  await page.mouse.up();
  await expectSize(workspace, 49);
  await divider.press("Enter");
  await expectSize(workspace, 36);
  await button(workspace, "Hide list").click();
  await button(workspace, "Show list").click();
  await expectSize(workspace, 36);
  // Leaving the page during a held drag must release capture without committing.
  await startDrag(page, workspace, 6);
  await expectSize(workspace, 42);
  await page.locator('#navigation a[href="/buttons"]').evaluate((link) => link.click());
  await page.getByRole("heading", { name: "Buttons", level: 1 }).waitFor();
  await page.mouse.up();
  assert.deepEqual(await page.evaluate(() => window.workspaceEvents), [
    ["sizeChanged", 49],
    ["resetRequested", null],
    ["collapseRequested", true],
    ["collapseRequested", false],
  ]);
}
