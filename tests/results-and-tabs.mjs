import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const focused = (loc) => loc.evaluate((el) => document.activeElement === el);

export async function checkResults(page, scope) {
  const region = scope.getByRole("region", { name: "Report results" });
  const dismiss = (title) => button(region, `Dismiss ${title}`);
  const run = button(scope, "Run checks");
  const add = button(scope, "Add reading");
  const pause = scope.getByRole("checkbox", { name: "Pause timers" });
  const polite = region.getByRole("status");
  const urgent = region.getByRole("alert");
  const reading = dismiss("New reading");
  const render = () => page.clock.runFor(64);

  await dismiss("Report saved").press("Enter");
  await render();
  assert.ok(await focused(dismiss("Export stopped")));
  await page.keyboard.press("Space");
  await render();
  assert.ok(await focused(run));
  await page.keyboard.press("Enter");
  await render();
  assert.ok(await focused(run));
  assert.equal(await region.locator(".jsy-notice:visible").count(), 2);
  assert.match(await polite.textContent(), /Report saved/);
  assert.doesNotMatch(await polite.textContent(), /Export stopped/);
  assert.match(await urgent.textContent(), /Export stopped/);
  await run.press("Enter");
  await render();
  assert.equal(await region.locator(".jsy-notice:visible").count(), 2);
  assert.equal((await polite.textContent()).trim(), "");
  assert.equal((await urgent.textContent()).trim(), "");
  await button(region, "Retry export").press("Enter");
  await render();
  assert.ok(await focused(dismiss("Export ready")));
  assert.match(await polite.textContent(), /Export ready/);
  assert.ok(await dismiss("Report saved").isVisible());

  // A timer counts only the unpaused, visible intervals. Moving focus to
  // a different result must also protect the rest of the region.
  await page.mouse.move(0, 0);
  await add.press("Enter");
  await render();
  assert.ok(await focused(add));
  await reading.waitFor();
  const visible = await reading.evaluate(
    (node) =>
      new Promise((resolve) => {
        const observer = new IntersectionObserver(
          ([entry]) => {
            observer.disconnect();
            resolve(entry.intersectionRatio);
          },
          { threshold: 0.75 },
        );
        observer.observe(node.closest(".jsy-notice"));
      }),
  );
  assert.ok(visible >= 0.75);
  await render();
  await page.clock.fastForward(3000);
  await reading.hover();
  await render();
  await page.clock.fastForward(9000);
  assert.ok(await reading.isVisible());
  await dismiss("Report saved").focus();
  await page.mouse.move(0, 0);
  await render();
  await page.clock.fastForward(9000);
  assert.ok(await reading.isVisible());
  await pause.check();
  await render();
  await page.clock.fastForward(9000);
  assert.ok(await reading.isVisible());
  await pause.uncheck();
  await render();
  await page.clock.fastForward(4000);
  assert.ok(await reading.isVisible());
  await page.clock.fastForward(1800);
  await render();
  assert.ok(await reading.isHidden());
  assert.ok(await focused(pause));
  assert.ok(await dismiss("Report saved").isVisible());
  assert.ok(await dismiss("Export ready").isVisible());
}

export async function checkTabs(page, scope) {
  const list = scope.getByRole("tablist", { name: "Station views" });
  const tab = (name) => list.getByRole("tab", { name, exact: true });
  const control = (name) => scope.getByRole("checkbox", { name });
  const panel = scope.getByRole("tabpanel");
  const reset = button(scope, "Reset tabs");
  const focusAndSelect = async (name, selected = name) => {
    await page.clock.runFor(64);
    assert.ok(await focused(tab(name)), `Expected focus on ${name}`);
    assert.equal(await list.locator('[tabindex="0"]').count(), 1);
    assert.equal(await tab(name).getAttribute("tabindex"), "0");
    assert.equal(await list.locator('[aria-selected="true"]').count(), 1);
    assert.equal(await tab(selected).getAttribute("aria-selected"), "true");
    assert.equal(await panel.count(), 1);
    assert.equal(await panel.getAttribute("id"), await tab(selected).getAttribute("aria-controls"));
    assert.equal(
      await panel.getAttribute("aria-labelledby"),
      await tab(selected).getAttribute("id"),
    );
  };
  const key = async (key, name, selected = name) => {
    await page.keyboard.press(key);
    await focusAndSelect(name, selected);
  };

  assert.ok(await tab("Archive").isDisabled());
  await tab("Overview").focus();
  await focusAndSelect("Overview");
  await key("ArrowRight", "Activity");
  await key("ArrowRight", "Notes");
  await key("ArrowRight", "Overview");
  await key("End", "Notes");
  await key("Home", "Overview");
  await scope.evaluate((node) => {
    node.dir = "rtl";
  });
  await key("ArrowLeft", "Activity");
  await key("ArrowRight", "Overview");
  await scope.evaluate((node) => {
    node.dir = "ltr";
  });

  await control("Keep current tab").check();
  await page.clock.runFor(64);
  await tab("Notes").click();
  await focusAndSelect("Notes", "Overview");
  assert.ok(await scope.getByText(/Selection kept/).isVisible());
  await page.keyboard.press("Tab");
  await page.clock.runFor(64);
  assert.ok(await focused(panel));
  assert.equal(await tab("Overview").getAttribute("tabindex"), "0");
  await control("Keep current tab").uncheck();
  await control("Vertical tabs").check();
  await control("Manual selection").check();
  await page.clock.runFor(64);
  assert.equal(await list.getAttribute("aria-orientation"), "vertical");
  await tab("Overview").focus();
  await key("ArrowDown", "Activity", "Overview");
  await key("ArrowDown", "Notes", "Overview");
  await key("Space", "Notes");
  await key("ArrowUp", "Activity", "Notes");
  await key("Enter", "Activity");
  assert.ok(await panel.getByText("Loading readings…").isVisible());
  await page.clock.fastForward(1000);
  await button(panel, "Close activity").press("Enter");
  await focusAndSelect("Notes");
  assert.equal(await tab("Activity").count(), 0);
  await page.clock.fastForward(1600);
  await focusAndSelect("Notes");
  assert.ok(await panel.getByText("Shift notes").isVisible());

  // Reopen the same key before its old request completes.
  await reset.click();
  await page.clock.runFor(64);
  await tab("Activity").click();
  await focusAndSelect("Activity");
  await page.clock.fastForward(1300);
  await button(panel, "Close activity").click();
  await focusAndSelect("Notes");
  await reset.click();
  await page.clock.runFor(64);
  await tab("Activity").click();
  await focusAndSelect("Activity");
  await page.clock.fastForward(1400);
  await page.clock.runFor(64);
  assert.ok(await panel.getByText("Loading readings…").isVisible());
  await page.clock.fastForward(1200);
  await page.clock.runFor(64);
  assert.ok(await panel.getByText(/Three readings arrived/).isVisible());
  await reset.click();
  await page.clock.runFor(64);
  assert.equal(await tab("Overview").getAttribute("aria-selected"), "true");
  assert.ok(await focused(reset));
}
