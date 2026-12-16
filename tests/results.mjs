import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });

export async function checkResultsTable(page, scope) {
  const root = scope.locator("native-results,station-table");
  const clock = page.clock;
  const press = async (name) => {
    await button(root, name).press("Enter");
    await clock.runFor(80);
  };
  const settle = () => clock.runFor(520);
  const reply = async (mode) => {
    await root.getByLabel("Next reply").selectOption(mode);
    await clock.runFor(80);
  };
  const search = root.getByRole("searchbox", { name: "Station name" });
  const filter = async (term) => {
    await search.fill(term);
    await clock.runFor(80);
    await press("Search");
  };
  const status = root.getByRole("status");
  const summary = () => status.locator("strong").textContent();
  const rows = () => root.locator("tbody th").allTextContents();
  const sort = root.locator("th[aria-sort]");
  const active = async () => (await root.locator("[aria-current=page]").textContent()).trim();
  const region = root.locator(".jsy-table-scroll");
  const busy = () => region.getAttribute("aria-busy");
  const selected = async (name, direction) => {
    assert.equal(await sort.count(), 1);
    assert.ok(await button(sort, name).isVisible());
    assert.equal(await sort.getAttribute("aria-sort"), direction);
  };
  assert.equal(await summary(), "All stations · 1–4 of 11");
  await selected("Station", "ascending");
  await reply("slow");
  await press("Reports");
  await press("Reports");
  assert.equal(await busy(), "true");
  await selected("Station", "ascending");
  assert.equal((await rows())[0], "Beacon Bay");
  await settle();
  await selected("Reports", "descending");
  assert.deepEqual(await rows(), ["Reef Point", "Long Pier", "Cedar Bay", "Stone Bay"]);
  await press("Next");
  assert.equal(await active(), "1");
  await settle();
  assert.equal(await active(), "2");
  assert.ok(await button(root, "Page 2").evaluate((el) => el.matches(":focus")));
  assert.deepEqual(await rows(), ["West Pier", "Harbour", "Beacon Bay", "South Pier"]);
  await press("Page 3");
  await settle();
  assert.equal(await summary(), "All stations · 9–11 of 11");
  assert.equal(await button(root, "Next").getAttribute("aria-disabled"), "true");
  await filter("Pier");
  await settle();
  assert.equal(await summary(), "“Pier” · 1–4 of 5");
  assert.equal(await active(), "1");
  await press("Next");
  await settle();
  assert.deepEqual(await rows(), ["North Pier"]);
  await clock.fastForward(6100);
  await clock.runFor(80);
  assert.deepEqual(await rows(), ["North Pier"]);
  await press("Clear");
  await settle();
  await reply("slow");
  await press("Next");
  await filter("Bay");
  await search.focus();
  await settle();
  await clock.fastForward(6100);
  await clock.runFor(80);
  assert.ok(await search.evaluate((el) => el.matches(":focus")));
  assert.equal(await summary(), "“Bay” · 1–3 of 3");
  assert.ok(await root.locator("nav").isHidden());
  const bays = ["Cedar Bay", "Stone Bay", "Beacon Bay"];
  assert.deepEqual(await rows(), bays);
  await reply("slow");
  await filter("Pier");
  await press("Cancel");
  assert.equal(await search.inputValue(), "Bay");
  assert.ok(await status.evaluate((el) => el.matches(":focus")));
  await reply("fail");
  await press("Level (m)");
  await settle();
  assert.match(await status.textContent(), /Could not load page 1 for “Bay” by level, ascending/);
  assert.equal(await busy(), "false");
  await selected("Reports", "descending");
  assert.deepEqual(await rows(), bays);
  await press("Retry");
  await settle();
  assert.ok(await status.evaluate((el) => el.matches(":focus")));
  await selected("Level (m)", "ascending");
  await filter("Hill");
  await settle();
  assert.ok(await region.isHidden());
  assert.match(await summary(), /No stations match “Hill”/);
  await press("Clear");
  await settle();
  assert.equal(await summary(), "All stations · 1–4 of 11");
  assert.equal((await rows())[0], "North Pier");
}

export async function checkResultEvents(_page, table) {
  const host = table.locator("jsy-result-window");
  await host.evaluate((el) => {
    const component = window.ng.getComponent(el);
    const events = [];
    el.events = events;
    component.pageRequested.subscribe((page) => events.push(["page", page]));
    component.sortRequested.subscribe((field) => events.push(["sort", field]));
    component.cancelRequested.subscribe((request) =>
      events.push(["cancel", request === el.pending]),
    );
    component.retryRequested.subscribe((request) => events.push(["retry", request === el.pending]));
  });
  const remember = () =>
    host.evaluate((el) => {
      el.pending = window.ng.getComponent(el).state().request;
    });
  for (const name of ["Previous", "Page 1"]) await button(table, name).evaluate((el) => el.click());
  const select = table.getByLabel("Next reply");
  await select.selectOption("slow");
  await button(table, "Next").click();
  await button(table, "Cancel").waitFor();
  await remember();
  await button(table, "Cancel").click();
  await select.selectOption("fail");
  await button(table, "Reports").click();
  await button(table, "Retry").waitFor();
  await remember();
  await button(table, "Retry").click();
  await table.locator('thead th:last-child[aria-sort="ascending"]').waitFor();
  assert.deepEqual(await host.evaluate((el) => el.events), [
    ["page", 2],
    ["cancel", true],
    ["sort", "reports"],
    ["retry", true],
  ]);
}
