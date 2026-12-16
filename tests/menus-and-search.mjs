import assert from "node:assert/strict";

const focused = (loc) => loc.evaluate((el) => document.activeElement === el);
const button = (scope, name) => scope.getByRole("button", { name, exact: true });

// An actual pointer can reach an aria-disabled control. Playwright click() would
// decline to send this input, which would leave the component guard untested.
async function point(page, loc) {
  const box = await loc.boundingBox();
  assert.ok(box);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

export async function checkMenu(page, scope) {
  const trigger = button(scope, "Selection commands");
  const menu = scope.getByRole("menu");
  const command = (name) => scope.getByRole("menuitem", { name, exact: true });
  const check = (name) => scope.getByRole("checkbox", { name, exact: true });
  const latest = command("Add latest station");
  const group = command("Add by status");
  const clear = command("Clear selection");
  const render = () => page.clock.runFor(80);
  const key = async (key, focus) => {
    await page.keyboard.press(key);
    await render();
    assert.ok(await focused(focus), `Focus after ${key}`);
  };
  const selection = async (...names) => {
    for (const name of ["North basin", "East channel", "Outer pier"]) {
      assert.equal(await check(name).isChecked(), names.includes(name), name);
    }
    assert.equal(await scope.locator("output").textContent(), `${names.length} of 3 selected`);
  };
  await check("Refresh while open").check();
  await render();
  await trigger.focus();
  await key("Enter", latest);
  assert.equal(await trigger.getAttribute("aria-expanded"), "true");
  assert.equal(await menu.getAttribute("aria-label"), "Selection commands");
  assert.ok(await latest.isEnabled());
  await page.clock.fastForward(2000);
  await render();
  assert.ok(await focused(latest));
  assert.equal(await latest.getAttribute("aria-disabled"), "true");
  const reason = await latest.getAttribute("aria-describedby");
  assert.equal((await scope.locator(`#${reason}`).textContent()).trim(), "Readings are updating.");
  await key("Enter", latest);
  await point(page, latest);
  await render();
  await selection();
  assert.ok(await menu.isVisible());
  await group.click();
  await render();
  assert.ok(await focused(command("Online")));
  await selection();
  await key("Escape", group);
  await key("Escape", trigger);
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  assert.ok(await menu.isHidden());

  await check("Refresh while open").uncheck();
  await render();
  await trigger.focus();
  await key("ArrowUp", clear);
  assert.ok(await clear.isDisabled());
  await key("ArrowDown", latest);
  await key("End", clear);
  await key("Home", latest);
  await key("c", clear);
  await key("ArrowUp", group);
  await key("ArrowRight", command("Online"));
  await key("ArrowLeft", group);
  await key("Enter", command("Online"));
  await key("ArrowDown", command("Delayed"));
  await key("Space", trigger);
  await selection("East channel");
  await key("ArrowDown", latest);
  await key("Tab", check("North basin"));
  assert.ok(await menu.isHidden());
  await trigger.click();
  await render();
  await scope.locator("h3").click();
  await render();
  assert.ok(await menu.isHidden());
  await selection("East channel");
  await scope.evaluate((node) => {
    node.dir = "rtl";
  });
  await trigger.focus();
  await key("Space", latest);
  await key("ArrowDown", group);
  await key("ArrowLeft", command("Online"));
  await key("ArrowRight", group);
  await clear.click();
  await render();
  await selection();
  await button(scope, "Select all").click();
  await render();
  await selection("North basin", "East channel", "Outer pier");
  await scope.evaluate((node) => {
    node.dir = "ltr";
  });
}

export async function checkSearch(page, scope) {
  const input = scope.getByRole("combobox", { name: "Station", exact: true });
  const toggle = button(scope, "Browse stations");
  const list = scope.getByRole("listbox");
  const option = (name) => list.getByRole("option", { name, exact: true });
  const render = () => page.clock.runFor(80);
  const key = async (key) => {
    await page.keyboard.press(key);
    await render();
  };
  const value = async (id, label) => {
    assert.equal(await scope.locator("[name=station]").inputValue(), id);
    assert.equal(await scope.locator("h3").textContent(), label);
  };
  const active = async (name) => {
    assert.ok(await focused(input));
    assert.equal(
      await input.getAttribute("aria-activedescendant"),
      await option(name).getAttribute("id"),
    );
    assert.equal(await list.locator("[aria-selected=true]").count(), 1);
    assert.equal(await option(name).getAttribute("aria-selected"), "true");
  };
  const closed = async (label) => {
    assert.equal(await input.inputValue(), label);
    assert.equal(await input.getAttribute("aria-expanded"), "false");
    assert.equal(await input.getAttribute("aria-activedescendant"), null);
    assert.ok(await list.isHidden());
  };
  await value("north", "North basin");
  await toggle.click();
  await render();
  assert.ok(await focused(input));
  assert.equal(await input.getAttribute("aria-controls"), await list.getAttribute("id"));
  await key("ArrowDown");
  await active("North basin");
  await key("ArrowDown");
  await active("Inner pier");
  await point(page, option("East channel (offline)"));
  await render();
  await active("Inner pier");
  await value("north", "North basin");

  // A prior option is visible while refreshing. Neither pointer nor Enter
  // may commit an option from the wrong response.
  await input.fill("pier");
  await render();
  assert.equal(await list.getAttribute("aria-busy"), "true");
  assert.equal(await input.getAttribute("aria-activedescendant"), null);
  await point(page, option("Inner pier"));
  await key("Enter");
  await value("north", "North basin");
  await input.fill("outer");
  await page.clock.runFor(450);
  assert.deepEqual(await list.getByRole("option").allTextContents(), ["Outer pier"]);
  await page.clock.fastForward(2000);
  await render();
  assert.deepEqual(await list.getByRole("option").allTextContents(), ["Outer pier"]);
  await key("Enter");
  await value("outer", "Outer pier");
  await closed("Outer pier");
  await key("ArrowUp");
  await active("Harbour entrance");
  await key("Escape");
  await closed("Outer pier");

  await input.fill("east");
  await page.clock.runFor(450);
  assert.ok(await option("East channel (offline)").isDisabled());
  await key("Enter");
  await value("outer", "Outer pier");
  await input.fill("lake");
  await page.clock.runFor(450);
  assert.ok(await scope.getByText("No stations found.").isVisible());
  await key("Escape");
  await closed("Outer pier");
  await input.fill("pier");
  await render();
  await key("Tab");
  await page.clock.fastForward(2100);
  await render();
  await closed("Outer pier");
  assert.ok(await focused(button(scope, "Clear choice")));
  await key("Enter");
  await value("", "None");
  await closed("");
  assert.ok(await focused(input));
  await toggle.click();
  await render();
  await option("South quay").click();
  await render();
  await value("south", "South quay");
  await closed("South quay");
  await button(scope, "Restore station").click();
  await render();
  await value("north", "North basin");
  await closed("North basin");
}
