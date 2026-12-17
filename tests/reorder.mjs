import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const focused = (loc) => loc.evaluate((el) => el === document.activeElement);
const list = (root) => root.locator(".jsy-reorder");
const names = (root) => list(root).locator("strong").allTextContents();
const tiles = (root) => root.locator(".jsy-launcher strong").allTextContents();
const initial = ["Workspace", "Readings", "Files", "Guide"];
const first = ["Files", "Workspace", "Readings", "Guide"];
const point = async (loc) => {
  const { x, y, width, height } = await loc.boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
};

async function drag(page, root, from, to) {
  const rows = list(root).locator("li");
  await list(root).evaluate((el) => el.scrollIntoView({ block: "center" }));
  const handle = rows.nth(from).locator(".jsy-reorder__handle");
  await handle.evaluate((el) =>
    el.addEventListener(
      "pointerdown",
      (e) => {
        el.pointer = e.pointerId;
      },
      { once: true },
    ),
  );
  const start = await point(handle);
  const end = await point(rows.nth(to));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await list(root)
    .locator(from < to ? ".jsy-reorder__after" : ".jsy-reorder__before")
    .waitFor();
  return handle;
}

export async function checkOrder(page, root) {
  const arrange = button(root, "Arrange");
  const save = button(root, "Save order");
  const up = button(root, "Move Files up");
  const down = button(root, "Move Files down");
  const handles = root.getByRole("checkbox", { name: "Drag handles" });
  const grips = list(root).locator(".jsy-reorder__handle:visible");
  const url = page.url();
  assert.deepEqual(await tiles(root), initial);
  await arrange.press("Enter");
  await up.waitFor();
  assert.equal(await root.getByRole("link").count(), 0);
  assert.ok(await focused(button(root, "Move Workspace down")));
  assert.ok(await save.isDisabled());
  assert.ok(await button(root, "Move Workspace up").isDisabled());
  assert.ok(await down.isDisabled());
  assert.equal(await root.getByRole("button", { name: /Move Guide/ }).count(), 0);
  assert.equal(await grips.count(), 3);
  await handles.uncheck();
  await grips.first().waitFor({ state: "hidden" });
  assert.equal(await grips.count(), 0);
  await up.press("Enter");
  await root.getByText("Files moved to position 2 of 4.").waitFor();
  assert.ok(await focused(up));
  await page.keyboard.press("Space");
  await root.getByText("Files moved to position 1 of 4.").waitFor();
  assert.deepEqual(await names(root), first);
  assert.ok(await focused(down));
  await handles.check();
  await grips.nth(2).waitFor();
  assert.equal(await grips.count(), 3);
  await button(root, "Cancel").click();
  await arrange.waitFor();
  assert.ok(await focused(arrange));
  assert.deepEqual(await tiles(root), initial);

  await arrange.click();
  await up.press("ArrowUp");
  await root.getByText("Files moved to position 2 of 4.").waitFor();
  await page.keyboard.press("ArrowUp");
  await root.getByText("Files moved to position 1 of 4.").waitFor();
  await save.press("Enter");
  await arrange.waitFor();
  assert.ok(await focused(arrange));
  assert.deepEqual(await tiles(root), first);

  await arrange.press("Enter");
  await down.press("ArrowDown");
  await root.getByText("Files moved to position 2 of 4.").waitFor();
  const partial = ["Workspace", "Files", "Readings", "Guide"];
  for (const reason of ["outside", "escape", "pointercancel", "lost", "blur"]) {
    const handle = await drag(page, root, 0, 2);
    if (reason === "outside") await page.mouse.move(2, 2);
    if (reason === "escape") await page.keyboard.press("Escape");
    if (reason === "pointercancel")
      await handle.evaluate((el) =>
        el.dispatchEvent(new PointerEvent("pointercancel", { pointerId: el.pointer })),
      );
    if (reason === "lost") {
      await handle.evaluate((el) => el.releasePointerCapture(el.pointer));
      await page.mouse.move(4, 4);
    }
    if (reason === "blur") await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await page.mouse.up();
    await root.locator(".jsy-reorder__moving").waitFor({ state: "hidden" });
    assert.equal(await list(root).locator(".jsy-reorder__before,.jsy-reorder__after").count(), 0);
    assert.deepEqual(await names(root), partial, reason);
    assert.ok(await save.isEnabled());
  }
  await drag(page, root, 2, 0);
  await page.mouse.up();
  await root.getByText("Readings moved to position 1 of 4.").waitFor();
  assert.deepEqual(await names(root), ["Readings", "Workspace", "Files", "Guide"]);
  assert.ok(await focused(button(root, "Move Readings down")));
  await page.keyboard.press("Escape");
  await arrange.waitFor();
  assert.deepEqual(await tiles(root), first);
  assert.equal(page.url(), url);

  await arrange.click();
  await drag(page, root, 0, 2);
  const refresh = button(root, "Refresh tools");
  await refresh.evaluate((el) => el.click());
  await root.getByText("Files removed. Draft reset.").waitFor();
  await page.mouse.up();
  assert.deepEqual(await names(root), ["Workspace", "Readings", "Guide"]);
  assert.ok(await save.isDisabled());
  await refresh.click();
  await root.getByText("Files restored. Draft reset.").waitFor();
  assert.deepEqual(await names(root), initial);
  await button(root, "Cancel").click();
  await arrange.waitFor();
  assert.equal(page.url(), url);
}

export async function checkTouchOrder(page, root) {
  const session = await page.context().newCDPSession(page);
  const send = (type, point) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] });
  try {
    await button(root, "Arrange").tap();
    await list(root).evaluate((el) => el.scrollIntoView({ block: "center" }));
    const rows = list(root).locator("li");
    for (const end of ["touchCancel", "touchEnd"]) {
      const handle = rows.nth(2).locator(".jsy-reorder__handle");
      const start = await point(handle);
      const target = await point(rows.first());
      await send("touchStart", start);
      await send("touchMove", target);
      await root.locator(".jsy-reorder__before").waitFor();
      await send(end);
      await root.locator(".jsy-reorder__moving").waitFor({ state: "hidden" });
      assert.deepEqual(await names(root), end === "touchCancel" ? initial : first);
    }
    await button(root, "Save order").tap();
    await button(root, "Arrange").waitFor();
    assert.deepEqual(await tiles(root), first);
  } finally {
    await session.detach();
  }
}

export async function checkOrderEvents(page, root) {
  const host = root.locator("jsy-reorder");
  await host.evaluate((el) => {
    const ctrl = window.ng.getComponent(el);
    el.events = [];
    ctrl.moveRequested.subscribe((request) => el.events.push(["move", request]));
    ctrl.orderProposed.subscribe((proposal) => el.events.push(["save", proposal]));
    ctrl.cancelRequested.subscribe(() => el.events.push(["cancel"]));
  });
  await button(root, "Move Files up").press("Enter");
  await button(root, "Cancel").click();
  await button(root, "Arrange").click();
  await button(root, "Move Workspace down").click();
  await button(root, "Move Workspace down").click();
  await button(root, "Save order").click();
  await button(root, "Arrange").waitFor();
  assert.deepEqual(await host.evaluate((el) => el.events), [
    ["move", { revision: 1, id: "files", beforeId: "records" }],
    ["cancel"],
    ["move", { revision: 1, id: "workspace", beforeId: "files" }],
    ["move", { revision: 1, id: "workspace", beforeId: null }],
    ["save", { revision: 1, orderedIds: ["records", "files", "workspace", "start"] }],
  ]);
  await button(root, "Arrange").click();
  await drag(page, root, 1, 0);
  await root.evaluate((el) => {
    const app = window.ng.getComponent(el);
    app.access.current.update((s) => ({ ...s, revision: s.revision + 1 }));
  });
  await root.locator(".jsy-reorder__moving").waitFor({ state: "hidden" });
  await page.mouse.up();
  assert.ok(await button(root, "Save order").isDisabled());
  assert.equal(await host.evaluate((el) => el.events.length), 5);
  assert.ok(await focused(button(root, "Move Files up")));
  await root.evaluate((el) => window.ng.getComponent(el).refresh());
  await root.getByText("Files removed. Draft reset.").waitFor();
  assert.ok(await focused(button(root, "Move Workspace up")));
  await root.evaluate((el) => {
    const app = window.ng.getComponent(el);
    app.access.current.update((s) => ({ ...s, revision: s.revision + 1, movableIds: [] }));
  });
  await root.locator(".jsy-reorder__actions").waitFor({ state: "hidden" });
  assert.ok(await focused(button(root, "Cancel")));
  await button(root, "Cancel").press("Enter");
}
