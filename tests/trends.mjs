import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const focused = (loc) => loc.evaluate((el) => document.activeElement === el);

function controls(page) {
  const panel = page.locator("gateway-history");
  const chart = panel.locator("svg.jsy-trend__chart");
  return {
    panel,
    chart,
    slider: panel.getByRole("slider"),
    legend: panel.locator("figcaption"),
    earlier: button(panel, "Earlier 5 min"),
    later: button(panel, "Later 5 min"),
    peak: button(panel, "Show incoming peak"),
    source: panel.getByLabel("Gateway", { exact: true }),
    current: panel.locator("tr[aria-current] button"),
  };
}

async function position(chart, index) {
  await chart.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = await chart.boundingBox();
  return { x: box.x + (box.width * index) / 12, y: box.y + box.height / 2 };
}

export async function trendFlow(page) {
  const { panel, chart, slider, legend, earlier, later, peak, source, current } = controls(page);
  async function selected(label, index, primary, comparison) {
    await current.filter({ hasText: label }).waitFor({ state: "attached" });
    await legend.getByText(label, { exact: true }).waitFor();
    await panel.locator(`tr:nth-child(${index + 1})[aria-current]`).waitFor({ state: "attached" });
    await panel
      .locator(`input[aria-valuetext="${label} · Incoming ${primary} · Outgoing ${comparison}"]`)
      .waitFor();
    assert.equal(await current.textContent(), label);
    assert.equal(await slider.inputValue(), String(index));
    assert.equal(
      await slider.getAttribute("aria-valuetext"),
      `${label} · Incoming ${primary} · Outgoing ${comparison}`,
    );
    assert.deepEqual(await legend.locator("span strong").allTextContents(), [primary, comparison]);
    const cursor = chart.locator(".jsy-trend__cursor");
    assert.ok(Math.abs(parseFloat(await cursor.getAttribute("x1")) - (index * 100) / 12) < 0.001);
  }
  await selected("09:12", 12, "28 Mbit/s", "8 Mbit/s");
  assert.equal(await chart.locator(".jsy-trend__line--comparison").count(), 1);
  assert.equal(await chart.locator("circle[r='1']").count(), 1);
  await slider.press("Home");
  for (let i = 0; i < 3; i++) await slider.press("ArrowRight");
  await selected("09:03", 3, "0 Mbit/s", "8 Mbit/s");
  const fourth = await position(chart, 4);
  await page.mouse.move(fourth.x, fourth.y);
  await legend.getByText("Preview 09:04").waitFor();
  assert.equal(await slider.inputValue(), "3");
  assert.equal(await current.textContent(), "09:03");
  await page.mouse.move(1, 1);
  await selected("09:03", 3, "0 Mbit/s", "8 Mbit/s");
  await page.mouse.click(fourth.x, fourth.y);
  await selected("09:04", 4, "No sample", "15 Mbit/s");
  assert.equal(await chart.locator("circle[r='3']").count(), 0);
  assert.equal(await chart.locator("rect").count(), 1);
  await slider.press("ArrowRight");
  await selected("09:05", 5, "18 Mbit/s", "11 Mbit/s");
  await slider.press("ArrowRight");
  await selected("09:06", 6, "No sample", "No sample");
  assert.equal(await chart.locator("circle[r='3'],rect").count(), 0);
  await panel.locator("summary").click();
  await button(panel, "09:04").press("Enter");
  await selected("09:04", 4, "No sample", "15 Mbit/s");
  assert.ok(await focused(current));
  assert.deepEqual(await panel.locator("tr[aria-current] td").allInnerTexts(), ["No sample", "15"]);
  await peak.click();
  await selected("09:08", 8, "46 Mbit/s", "10 Mbit/s");
  await later.click();
  await selected("09:08", 3, "46 Mbit/s", "10 Mbit/s");
  await later.press("Enter");
  await selected("09:22", 12, "27 Mbit/s", "9 Mbit/s");
  await panel
    .getByRole("status")
    .filter({ hasText: /outside this period/ })
    .waitFor();
  assert.ok(await focused(later));
  assert.equal(await later.getAttribute("aria-disabled"), "true");
  await earlier.click();
  await selected("09:17", 12, "29 Mbit/s", "11 Mbit/s");
  await earlier.click();
  await selected("09:12", 12, "28 Mbit/s", "8 Mbit/s");
  await slider.press("Home");
  await source.selectOption("Workshop");
  await selected("09:12", 12, "32 Mbit/s", "35 Mbit/s");
  assert.equal((await panel.getByRole("status").innerText()).trim(), "");
  assert.ok(await panel.locator("details").evaluate((el) => el.open));

  // Both sources end at index 12. Change the native value and source before one render.
  await panel.evaluate((host) => {
    const input = host.querySelector("input");
    input.valueAsNumber = 0;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const gateway = host.querySelector("select");
    gateway.value = "Studio";
    gateway.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await selected("09:12", 12, "28 Mbit/s", "8 Mbit/s");
}

export async function trendEvents(page) {
  const { panel, chart, slider, earlier, later, peak, legend, current } = controls(page);
  const component = panel.locator("jsy-trend");
  await component.evaluate((el) => {
    const trend = window.ng.getComponent(el);
    window.trendEvents = [];
    trend.sampleRequested.subscribe((e) => window.trendEvents.push(e));
    trend.rangeRequested.subscribe((e) => window.trendEvents.push(e));
  });
  const point = await position(chart, 8);
  await page.mouse.move(point.x, point.y);
  await legend.getByText("Preview 09:08").waitFor();
  await chart.dispatchEvent("pointercancel");
  await legend.getByText("09:12", { exact: true }).waitFor();
  await earlier.press("Enter");
  await peak.click();
  assert.deepEqual(await page.evaluate(() => window.trendEvents), []);
  assert.equal(
    await component.evaluate((el) =>
      window.ng.getComponent(el).selectSample({ seriesId: "Workshop", sampleId: "09:03" }),
    ),
    false,
  );
  await current.filter({ hasText: "09:08" }).waitFor({ state: "attached" });
  assert.equal(await slider.inputValue(), "8");
  // An enclosing form may reset its own fields during inspection.
  await slider.evaluate((input) => {
    const form = document.createElement("form");
    form.id = "host-settings";
    document.body.append(form);
    input.setAttribute("form", form.id);
    form.reset();
    input.removeAttribute("form");
    form.remove();
  });
  assert.equal(await slider.inputValue(), "8");
  await slider.press("Home");
  await panel.locator("summary").click();
  await current.focus();
  // Simulate a moving window while the keyboard user is still on the oldest row.
  await later.evaluate((el) => el.click());
  await panel.locator("input:focus").waitFor();
  assert.equal(await current.textContent(), "09:17");
  assert.deepEqual(await page.evaluate(() => window.trendEvents), [
    { seriesId: "Studio", sampleId: "09:00" },
    { seriesId: "Studio", firstId: "09:00", lastId: "09:12", direction: "later" },
  ]);
}

export async function touchTrend(page) {
  const { panel, chart, slider, current, later } = controls(page);
  const point = await position(chart, 3);
  await page.touchscreen.tap(point.x, point.y);
  await panel
    .locator("tr[aria-current] button")
    .filter({ hasText: "09:03" })
    .waitFor({ state: "attached" });
  assert.equal(await slider.inputValue(), "3");
  assert.equal(await slider.getAttribute("dir"), "ltr");
  const disclosure = panel.locator("details");
  if (!(await disclosure.evaluate((el) => el.open))) await panel.locator("summary").tap();
  await button(panel, "09:08").tap();
  await later.tap();
  await panel.locator("tr:nth-child(4)[aria-current]").waitFor();
  await panel.locator("tr[aria-current] button").filter({ hasText: "09:08" }).waitFor();
  assert.equal(await current.textContent(), "09:08");
  assert.equal(await slider.inputValue(), "3");
  assert.ok(
    await panel.locator(".jsy-table-scroll").evaluate((el) => el.scrollWidth === el.clientWidth),
  );
}
