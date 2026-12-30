import assert from "node:assert/strict";

const remote = "Remote access";
const local = "Check local sign-in";
const outside = "Check outside sign-in";
const backup = "Check recovery plan";
const report = "Read certificate report";
const select = (page, label, value) =>
  page.getByRole("combobox", { name: label, exact: true }).selectOption(value);
const result = (page, value) => select(page, "Simulate outside sign-in", value);
const addresses = (page) => page.locator("panel-trust code").allTextContents();
const ready = "Ready for travel · 3 of 3";
const count = (page, n) =>
  page.getByText(n === 3 ? ready : `Not ready · ${n} of 3`, { exact: true }).waitFor();

export async function trustChecks({ open, button, click, entry, go, text, installed, fits }) {
  const page = await open({ clock: true });
  await go(page, remote);
  await count(page, 0);
  await fits(page);
  await page.locator("h2:focus", { hasText: remote }).waitFor();
  const read = async (value) => {
    await select(page, "Next simulated report", value);
    await click(page, report);
  };
  await click(page, local);
  await click(page, outside);
  await click(page, backup);
  await count(page, 2);
  assert.deepEqual(await addresses(page), ["dock.example"]);
  for (const [scenario, reason] of [
    ["wrong", "Wrong gateway"],
    ["mismatch", "Certificate changed"],
    ["denied", "Sign-in failed"],
    ["unavailable", "No observation"],
  ]) {
    await result(page, "confirmed");
    await click(page, outside);
    await count(page, 3);
    await result(page, scenario);
    await click(page, outside);
    await count(page, 2);
    await text(page.getByRole("region", { name: "Outside network" }).locator("header"), reason);
    assert.deepEqual(await addresses(page), ["dock.example"]);
  }
  await result(page, "confirmed");
  await click(page, outside);
  await count(page, 3);
  assert.deepEqual(await addresses(page), ["dock.example", "passage.example"]);
  assert.equal(await page.locator("panel-trust a, panel-trust [href]").count(), 0);
  await read("renewed");
  await count(page, 1);
  await text(page, "C-18");
  assert.deepEqual(await addresses(page), []);
  await click(page, outside);
  await count(page, 2);
  assert.deepEqual(await addresses(page), ["passage.example"]);
  await click(page, local);
  await count(page, 3);
  await select(page, "Simulate contact response", "absent");
  await click(page, backup);
  await count(page, 2);
  await text(page, "Unavailable");
  await read("partial");
  await text(page, "No address reported");
  await count(page, 0);
  assert.equal(await button(page, outside).count(), 0);
  assert.deepEqual(await addresses(page), []);
  await click(page, local);
  await count(page, 1);
  await text(page.getByRole("region", { name: "Local network" }).locator("header"), "Verified");
  assert.deepEqual(await addresses(page), ["dock.example"]);
  for (const [sample, status] of [
    ["expired", "Expired"],
    ["missing", "Unknown"],
  ]) {
    await read(sample);
    await text(page.locator("panel-trust jsy-metric"), status);
    await count(page, 0);
    assert.equal(await button(page, local).count(), 0);
    assert.deepEqual(await addresses(page), []);
  }
  await read("renewed");
  await result(page, "confirmed");
  await select(page, "Simulate contact response", "confirmed");
  for (const action of [local, outside, backup]) await click(page, action);
  await count(page, 3);
  await page.clock.fastForward(61000);
  await count(page, 0);
  assert.deepEqual(await addresses(page), []);
  for (const action of [local, outside, backup]) await click(page, action);
  await count(page, 3);
  await page.clock.fastForward(31000);
  await count(page, 0);
  assert.deepEqual(await addresses(page), []);
  assert.ok(await button(page, report).isDisabled());
  await click(page, "Refresh report");
  await count(page, 3);
  await go(page, "Overview");
  await page.locator("h2:focus", { hasText: "Harbour gateway" }).waitFor();
  await click(page, "Review restart");
  await click(page, "Restart gateway");
  await text(page, "Disconnected");
  // The page stays in the menu and says what has to happen first. Back leads to the overview.
  await go(page, remote);
  await text(page, "This page opens again when the change is verified.");
  await button(page, "Reconnect").waitFor();
  assert.equal(await page.locator("panel-trust").count(), 0);
  await page.goBack();
  for (const action of ["Reconnect", "Check boot", "Check access"]) await click(page, action);
  await go(page, remote);
  await count(page, 0);
  await text(page, "Different gateway or boot");
  assert.deepEqual(await addresses(page), []);
  await read("renewed");
  await click(page, local);
  await count(page, 1);
  await page.reload();
  await count(page, 0);
  await page.close();

  const touch = await open({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    colorScheme: "dark",
  });
  await entry(touch, remote).tap();
  await count(touch, 0);
  await result(touch, "confirmed");
  for (const action of [outside, backup, local]) await button(touch, action).tap();
  await count(touch, 3);
  await fits(touch);
  await touch.evaluate(() => (document.body.dataset.jsyScale = "200"));
  await fits(touch);
  await button(touch, report).tap();
  await count(touch, 1);
  await fits(touch);
  await touch.close();

  const audit = await open({ build: "panel-pilot-audit" });
  await go(audit, remote);
  const view = audit.locator("panel-trust");
  await count(view, 0);
  const certificate = view.locator("jsy-metric dt");
  await text(view, "Panel certificate · GW-07");
  assert.ok(await installed(certificate, "jsy-metric", "JsyMetric"));
  const choice = view.getByLabel("Simulate outside sign-in", { exact: true });
  assert.ok(await installed(choice, "jsy-field", "JsyField"));
  assert.ok(await installed(choice, "select", "JsyFieldControl"));
  assert.ok(await installed(button(view, outside), "button", "JsyButton"));
  await audit.close();
}
