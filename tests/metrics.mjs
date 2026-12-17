import assert from "node:assert/strict";

const focused = (locator) => locator.evaluate((el) => document.activeElement === el);

function controls(page) {
  const panel = page.locator("gateway-monitor");
  const metric = panel.locator("jsy-metric");
  const data = metric.locator("dl");
  return {
    panel,
    metric,
    data,
    time: data.locator("time"),
    source: panel.getByLabel("Gateway", { exact: true }),
    response: panel.getByLabel("Simulated response"),
    refresh: metric.getByRole("button", { name: /^Refresh/ }),
    inspect: metric.getByRole("button", { name: /^Inspect/ }),
    release: panel.getByRole("button", { name: /^Release/ }),
    report: (title) => panel.locator(".jsy-notice__title").filter({ hasText: title }),
  };
}

export async function metricFlow(page, openTopic) {
  const { panel, data, time, source, response, refresh, inspect, release, report } = controls(page);
  const reading = async (value, observed, state) => {
    await data.getByText(state, { exact: true }).waitFor();
    assert.equal((await data.locator("dd").first().innerText()).trim(), value);
    assert.equal(await time.getAttribute("datetime"), `2026-06-01T${observed}:00.000Z`);
    assert.ok(await data.getByText(`${observed} UTC`, { exact: true }).isVisible());
  };
  await reading("12.4 Mbit/s", "10:28", "Current");
  await refresh.press("Enter");
  await report("Refresh failed").waitFor();
  await reading("12.4 Mbit/s", "10:28", "Last known");
  assert.ok(await focused(refresh));
  await panel.getByRole("button", { name: /Dismiss Refresh failed/ }).click();
  await report("Refresh failed").waitFor({ state: "detached" });
  await data.getByText(/did not answer/).waitFor();
  await reading("12.4 Mbit/s", "10:28", "Last known");

  await inspect.press("Enter");
  const dialog = panel.getByRole("dialog", { name: "Reading at inspection" });
  await dialog.waitFor();
  assert.equal(await dialog.locator("time").getAttribute("datetime"), "2026-06-01T10:28:00.000Z");
  await dialog.getByText("studio-in", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await focused(inspect));

  await response.selectOption("older");
  await refresh.click();
  await report("Older reading ignored").waitFor();
  await reading("12.4 Mbit/s", "10:28", "Last known");
  await response.selectOption("new");
  await refresh.click();
  await reading("18.6 Mbit/s", "10:33", "Current");

  // A retired attempt has the same source and timestamp on the return visit.
  await response.selectOption("hold");
  await refresh.click();
  await release.waitFor();
  await source.selectOption("Workshop");
  await data.getByText("No data", { exact: true }).waitFor();
  assert.equal(await time.count(), 0);
  await source.selectOption("Studio");
  await reading("18.6 Mbit/s", "10:33", "Current");
  await release.click();
  await report("Studio reply ignored").waitFor();
  await reading("18.6 Mbit/s", "10:33", "Current");

  await source.selectOption("Workshop");
  await response.selectOption("timeout");
  await refresh.click();
  await report("Refresh failed").waitFor();
  assert.equal(await time.count(), 0);
  await data.getByText("No data", { exact: true }).waitFor();
  await response.selectOption("new");
  await refresh.click();
  await reading("0 Mbit/s", "10:36", "Current");

  await response.selectOption("hold");
  await refresh.click();
  await release.waitFor();
  await openTopic(page, "Buttons");
  await panel.waitFor({ state: "detached" });
  await openTopic(page, "Measurement status");
  await reading("12.4 Mbit/s", "10:28", "Current");
  assert.equal(await release.count(), 0);
}

export async function metricEvents(page) {
  const { metric, data, response, refresh, inspect, release, time } = controls(page);
  await metric.evaluate((el) => {
    const control = window.ng.getComponent(el);
    window.measurements = [];
    control.refreshRequested.subscribe((e) => window.measurements.push(e));
    control.findingRequested.subscribe((e) => window.measurements.push(e));
  });
  await response.selectOption("hold");
  await refresh.evaluate((button) => {
    button.focus();
    button.click();
    button.click();
  });
  await release.waitFor();
  assert.ok(await focused(refresh));
  assert.equal(await refresh.getAttribute("aria-disabled"), "true");
  assert.equal(await data.getAttribute("aria-busy"), "true");
  await refresh.press("Enter");
  await inspect.click();
  const expected = { sourceId: "studio-in", observedAt: "2026-06-01T10:28:00.000Z" };
  const dialog = page.getByRole("dialog", { name: "Reading at inspection" });
  await dialog.waitFor();
  assert.deepEqual(await page.evaluate(() => window.measurements), [
    expected,
    { ...expected, findingId: "traffic" },
  ]);
  // Deliver an update while the original report is being read.
  await release.evaluate((el) => el.click());
  await time.filter({ hasText: "10:31 UTC" }).waitFor();
  assert.equal(await dialog.locator("time").getAttribute("datetime"), expected.observedAt);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await focused(inspect));
}

export async function touchMetric(page) {
  const { panel, data, source, response, refresh, inspect, release, report } = controls(page);
  assert.equal(await data.locator("small").evaluate((el) => el.getClientRects().length), 1);
  await response.selectOption("hold");
  await refresh.tap();
  await release.waitFor();
  await source.selectOption("Workshop");
  await data.getByText("No data", { exact: true }).waitFor();
  await release.tap();
  await report("Studio reply ignored").waitFor();
  assert.equal(await data.locator("time").count(), 0);
  await inspect.tap();
  const dialog = panel.getByRole("dialog", { name: "Reading at inspection" });
  await dialog.getByText("workshop-in", { exact: true }).waitFor();
  assert.ok(await dialog.evaluate((el) => el.scrollHeight <= el.clientHeight + 1));
  await dialog.getByRole("button", { name: "Done" }).tap();
  await dialog.waitFor({ state: "hidden" });
}
