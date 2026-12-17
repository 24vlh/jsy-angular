import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const link = (root, name) => root.getByRole("link", { name, exact: true });

export async function developerFlow(page) {
  const kit = page.locator("kit-handbook");
  const tabs = kit.locator(".jsy-project__tabs");
  const tree = kit.locator(".jsy-project__tree");
  const current = async (name) => {
    await kit.getByRole("heading", { name, exact: true }).waitFor();
    assert.equal(await tabs.locator("[aria-current=page]").count(), 1);
  };
  await current("Gauge kit handbook");
  assert.equal(await tabs.getByRole("link").count(), 5);
  await button(kit, "Help").click();
  await kit.getByRole("dialog", { name: "Handbook help" }).waitFor();
  await page.keyboard.press("Escape");
  await kit.locator("button:focus").filter({ hasText: "Help" }).waitFor();
  await link(tree, "Sampling intervals").press("Enter");
  await current("Sampling intervals");
  await kit.locator('[tabindex="-1"]:focus').waitFor();
  assert.equal(await tree.locator("[aria-current=page]").innerText(), "Sampling intervals");
  await link(kit, "Compare editions").click();
  await current("Changes on main");
  assert.equal(await tree.count(), 0);
  assert.match(await kit.locator("del").innerText(), /30/);
  await page.goBack();
  await current("Sampling intervals");
  await page.goForward();
  await current("Changes on main");

  await link(tabs, "Setup").click();
  await current("Choose a setup route");
  await button(kit, "Check inputs").click();
  assert.ok(await button(kit, "Continue to details").isDisabled());
  await kit.getByRole("checkbox").check();
  await button(kit, "Continue to details").click();
  const field = kit.getByRole("textbox", { name: "Kit name" });
  await field.fill("   ");
  await kit.getByText("Enter a kit name.", { exact: true }).waitFor();
  assert.ok(await button(kit, "Review plan").isDisabled());
  await field.fill("Local test kit");
  await kit.getByLabel("Extra disks").selectOption("2");
  await button(kit, "Disk list reference").press("Enter");
  await current("Choose the number of disks");
  assert.ok(!page.url().includes("Local"));
  assert.ok(!JSON.stringify(await page.evaluate(() => history.state)).includes("Local"));
  await button(kit, "Back to setup").click();
  await kit.locator("button:focus").filter({ hasText: "Disk list reference" }).waitFor();
  assert.equal(await field.inputValue(), "Local test kit");
  assert.equal(await kit.getByLabel("Extra disks").inputValue(), "2");
  assert.equal(await tree.locator("[aria-current=step]").innerText(), "3. Kit details");
  await button(kit, "Review plan").click();
  await button(kit, "Record review").click();
  await kit.getByText("Review recorded in this example.").waitFor();
  await link(tree, "3. Kit details").click();
  await field.fill("Revised kit");
  await button(kit, "Review plan").click();
  assert.ok(await button(kit, "Record review").isEnabled());
  await page.reload();
  await current("Review plan");
  assert.ok(await button(kit, "Record review").isDisabled());

  await link(tabs, "Setup").click();
  await kit.getByRole("radio", { name: /Import a plan/ }).check();
  await button(kit, "Check inputs").click();
  await kit.getByRole("checkbox").check();
  await button(kit, "Continue to details").click();
  const source = kit.getByLabel("Sample plan");
  await button(kit, "Import example").click();
  await kit.getByText(/Imported Harbour/).waitFor();
  await source.selectOption({ label: "Estuary" });
  await kit.locator("pre code").filter({ hasText: "Estuary" }).waitFor();
  await button(kit, "Import example").click();
  await kit.getByText(/Conflicting disk fields/).waitFor();
  assert.ok(await button(kit, "Review plan").isDisabled());
  await link(kit, "Plan format").click();
  await current("Plan reader");
  await button(kit, "Back to setup").click();
  await current("Import a sample plan");
  assert.equal(await source.inputValue(), "2");
  await button(kit, "Use last valid plan").click();
  await kit.getByText(/Imported Harbour/).waitFor();
  assert.equal(await source.inputValue(), "0");
  await button(kit, "Review plan").click();
  await button(kit, "Record review").click();
  await link(kit, "Migration report").click();
  await button(kit, "Simulate expiry").click();
  await button(kit, "Back to setup").click();
  await kit.getByText(/Review expired/).waitFor();
  assert.ok(await button(kit, "Record review").isDisabled());

  await link(tabs, "Files").click();
  await kit.getByRole("searchbox").fill(".csv");
  await kit.getByRole("rowheader", { name: "config/sampling.ini" }).waitFor({ state: "detached" });
  assert.equal(await kit.getByRole("rowheader").count(), 1);
  assert.equal(await tree.getByRole("link").count(), 2);
  await link(kit.locator("table"), "config/stations.csv").click();
  await button(kit, "Copy").click();
  await kit.getByText("Copied", { exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    "station,unit\nBasin,m\nPier,m",
  );
  await link(tree, "config/sampling.ini").click();
  await link(kit, "Compare intervals").click();
  await current("Changes on main");
  await link(tabs, "Tools").click();
  await current("Tool index");
  assert.equal(await button(kit, "Back to setup").count(), 0);
  const search = kit.getByRole("searchbox");
  await search.fill("unknown");
  await button(kit, "Clear filter").click();
  await search.fill("storage");
  const results = kit.getByRole("navigation", { name: "Tool results" });
  await results.getByRole("link", { name: /Disk list/ }).waitFor();
  await results.getByRole("link", { name: /Plan reader/ }).waitFor({ state: "detached" });
  assert.equal(await results.getByRole("link").count(), 1);
  await results.getByRole("link").click();
  await current("Choose the number of disks");
  await page.goBack();
  await current("Tool index");
  assert.equal(await search.inputValue(), "storage");
  await link(tabs, "Handbook").click();
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("Unavailable")) },
      configurable: true,
    }),
  );
  await button(kit, "Copy").click();
  await kit.getByText(/Select the text and use/).waitFor();
  assert.equal(await kit.locator("pre code").textContent(), "gauge inspect --inputs");
}

export async function touchDeveloper(page) {
  const kit = page.locator("kit-handbook");
  const browse = button(kit, "Browse handbook");
  const tree = kit.locator(".jsy-project__tree");
  await tree.waitFor({ state: "hidden" });
  await browse.tap();
  await tree.waitFor();
  await link(tree, "Overview").tap();
  await tree.waitFor({ state: "hidden" });
  assert.ok(await kit.locator('[tabindex="-1"]:focus').isVisible());
  await browse.tap();
  await tree.waitFor();
  await link(tree, "Overview").press("Escape");
  await tree.waitFor({ state: "hidden" });
  assert.ok(await browse.evaluate((el) => document.activeElement === el));
  await browse.tap();
  await tree.waitFor();
  await link(tree, "Sampling intervals").tap();
  await kit.getByRole("heading", { name: "Sampling intervals" }).waitFor();
  await tree.waitFor({ state: "hidden" });
  assert.equal(await browse.getAttribute("aria-expanded"), "false");
  await link(kit, "Compare editions").tap();
  await kit.getByRole("heading", { name: "Changes on main" }).waitFor();
}

export async function developerEvents(kit) {
  const result = await kit.locator("jsy-developer").evaluate((root) => {
    const component = window.ng.getComponent(root);
    const events = [];
    const subscription = component.navigationRequested.subscribe((id) => events.push(id));
    const a = root.querySelector('a[href$="#kit-intervals"]');
    // Capture would-be native actions without actually opening another tab.
    function activate(options) {
      let prevented;
      a.addEventListener(
        "click",
        (event) => {
          prevented = event.defaultPrevented;
          event.preventDefault();
        },
        { once: true },
      );
      a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...options }));
      return prevented;
    }
    const handled = [
      activate({ ctrlKey: true }),
      activate({ metaKey: true }),
      activate({ shiftKey: true }),
      activate({ button: 1 }),
      activate({}),
    ];
    subscription.unsubscribe();
    return { events, handled };
  });
  assert.deepEqual(result, { events: ["intervals"], handled: [false, false, false, false, true] });
}
