import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { chromium } from "playwright";
import { assertPublicFile } from "../scripts/privacy.mjs";

const origin = "http://127.0.0.1:4212";
const local = process.env.PATH.split(delimiter)
  .map((dir) => join(dir, "chromium-browser"))
  .find((path) => existsSync(path));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (process.env.GITHUB_ACTIONS ? undefined : local),
});
const errors = [];
async function open({ build = "panel-pilot", start = "normal", clock = false, ...options } = {}) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, ...options });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) errors.push(message.text());
  });
  const base = join("dist", build, "browser");
  const files = new Set(await readdir(base, { recursive: true }));
  // Fulfil only the installed production or audit build. A device, guide or
  // development server cannot supply a missing asset or answer a request.
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const name = url.pathname.slice(1) || "index.html";
    if (url.origin !== origin || !files.has(name) || route.request().method() !== "GET") {
      errors.push("Unexpected request");
      return route.abort();
    }
    const path = join(base, name);
    if (/\.(?:html|css|js)$/.test(name)) assertPublicFile(name, await readFile(path));
    return route.fulfill({ path });
  });
  if (clock) await page.clock.install();
  await page.goto(`${origin}/?start=${start}`);
  return page;
}

const button = (page, name) => page.getByRole("button", { name, exact: true });
const click = (page, name) => button(page, name).click();
const text = (page, value) => page.getByText(value, { exact: true }).first().waitFor();
const dialog = (page) => page.getByRole("dialog");
const relay = (page) => page.getByRole("region", { name: "Relay service" });
const version = async (page, expected) => {
  await relay(page).waitFor();
  assert.equal(await relay(page).locator("dd").first().innerText(), expected);
};
async function fits(page) {
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (await dialog(page).count()) {
    assert.ok(
      await dialog(page).evaluate((node) => {
        const footer = node.querySelector("footer").getBoundingClientRect();
        return (
          node.scrollWidth <= node.clientWidth &&
          node.scrollHeight <= node.clientHeight + 1 &&
          footer.bottom <= innerHeight &&
          footer.top >= 0
        );
      }),
    );
  }
}
async function simulate(page, scenario, blocker = "none", action = "Read report") {
  await click(page, "Simulation controls");
  await dialog(page).getByLabel("Next report").selectOption(scenario);
  await dialog(page).getByLabel("Update compatibility").selectOption(blocker);
  await click(page, action);
  await dialog(page).waitFor({ state: "hidden" });
}

async function startup() {
  for (const [start, reason] of Object.entries({
    offline: "No response",
    identity: "Another gateway",
    system: "Unsupported system",
    contract: "incomplete",
    stale: "out of order",
    access: "Operator access",
  })) {
    const page = await open({ start });
    await text(page, "Workspace unavailable");
    assert.match(await page.getByRole("alert").innerText(), new RegExp(reason));
    assert.equal(await page.locator("jsy-metric, jsy-review, input, .jsy-facts").count(), 0);
    await click(page, "Reconnect");
    await text(page, "Access verified");
    assert.equal(await page.locator("jsy-metric").count(), 3);
    await page.close();
  }
  const page = await open();
  await text(page, "Connected");
  await page.evaluate(() => sessionStorage.setItem("gateway-simulation-v1", "{"));
  await page.reload();
  await text(page, "Workspace unavailable");
  assert.equal(await page.locator("jsy-metric").count(), 0);
  await simulate(page, "normal", "none", "Start over");
  await text(page, "Connected");
  await page.close();
}

async function update() {
  const page = await open();
  await text(page, "Update available");
  await fits(page);
  assert.ok(await page.evaluate(() => document.body.scrollHeight <= innerHeight));
  await click(page, "Pause");
  await click(page, "Refresh report");
  await text(page, "Paused · 1 new");
  assert.equal(await page.locator(".jsy-log__entry").count(), 1);
  await click(page, "Resume");
  await text(page, "Following");
  assert.equal(await page.locator(".jsy-log__entry").count(), 2);
  for (const [blocker, reason] of Object.entries({
    dependency: "Transport",
    configuration: "8080",
    release: "system 2.0",
    rollback: "rollback copy",
  })) {
    await simulate(page, "normal", blocker);
    await text(page, "Update blocked");
    assert.ok((await relay(page).innerText()).includes(reason));
    await click(page, "Review update");
    await dialog(page).getByRole("alert").waitFor();
    assert.ok((await dialog(page).innerText()).includes(reason));
    assert.ok(await button(page, "Install update").isDisabled());
    await page.keyboard.press("Escape");
    await page.locator("jsy-review button:focus").waitFor();
  }
  await simulate(page, "normal");
  await text(page, "Update available");
  await button(page, "Review update").press("Enter");
  await dialog(page).locator("h3:focus").waitFor();
  await button(page, "Install update").press("Enter");
  await text(page, "Update accepted. Last observed version was 2.4.0.");
  await version(page, "2.4.0");
  assert.equal(await page.locator("jsy-review").count(), 0);
  assert.ok(
    await button(page, "Check version").evaluate((node) => node === document.activeElement),
  );
  await simulate(page, "identity");
  await text(page, "Verification interrupted");
  assert.equal(await page.locator("jsy-metric").count(), 0);
  await click(page, "Reconnect");
  await text(page, "Relay is still running 2.4.0. Check again for 2.5.0.");
  await version(page, "2.4.0");
  await page.reload();
  await text(page, "Relay 2.5.0 verified on GW-07.");
  await version(page, "2.5.0");
  assert.equal(await button(page, "Review update").count(), 0);
  await page.close();
}

async function restart() {
  const page = await open({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    colorScheme: "dark",
  });
  await button(page, "Review restart").tap();
  await dialog(page).waitFor();
  await fits(page);
  await button(page, "Restart gateway").tap();
  await text(page, "Disconnected");
  assert.equal(await page.locator("jsy-metric,jsy-review").count(), 0);
  await button(page, "Reconnect").tap();
  await text(page, "Previous boot");
  await simulate(page, "stale");
  await text(page, "Verification interrupted");
  await button(page, "Reconnect").tap();
  await text(page, "Access pending");
  await text(page, "43");
  assert.equal(await button(page, "Review restart").count(), 0);
  await simulate(page, "access");
  await text(page, "Access pending");
  await button(page, "Check access").tap();
  await text(page, "Restart verified. Boot 42 changed to 43 and operator access works.");
  await text(page, "Access verified");
  await fits(page);
  await button(page, "Simulation controls").tap();
  await dialog(page).waitFor();
  await fits(page);
  await page.close();
}

async function expiry() {
  const page = await open({ clock: true, forcedColors: "active" });
  await click(page, "Review update");
  await dialog(page).waitFor();
  await page.clock.fastForward(91_000);
  await dialog(page).getByRole("alert").waitFor();
  assert.ok(await button(page, "Install update").isDisabled());
  await click(page, "Cancel");
  await text(page, "Report expired");
  assert.equal(await page.locator(".jsy-metric--warning").count(), 3);
  await click(page, "Refresh report");
  await text(page, "Connected");
  await click(page, "Review update");
  assert.ok(await button(page, "Install update").isEnabled());
  await page.close();
}

async function installed(node, selector, name) {
  await node.waitFor();
  return node.evaluate(
    (child, [selector, name]) => {
      const host = child.closest(selector);
      if (!host) return false;
      const type = window.panelTypes[name];
      return (
        window.ng.getComponent(host) instanceof type ||
        window.ng.getDirectives(host).some((directive) => directive instanceof type)
      );
    },
    [selector, name],
  );
}

async function ownership() {
  const page = await open({ build: "panel-pilot-audit" });
  const metric = page.locator("jsy-metric dt").first();
  assert.ok(await installed(metric, "jsy-metric", "JsyMetric"));
  assert.ok(await installed(button(page, "Pause"), "jsy-live-log", "JsyLiveLog"));
  assert.ok(await installed(button(page, "Refresh report"), "button", "JsyButton"));
  for (const [open, submit] of [
    ["Review update", "Install update"],
    ["Review restart", "Restart gateway"],
  ]) {
    await click(page, open);
    assert.ok(await installed(button(page, submit), "jsy-review", "JsyReview"));
    assert.ok(await installed(button(page, submit), "dialog", "JsyDialog"));
    await click(page, "Cancel");
  }
  await page
    .locator("jsy-metric")
    .first()
    .evaluate((node) => node.replaceWith(node.cloneNode(true)));
  assert.equal(await installed(metric, "jsy-metric", "JsyMetric"), false);
  await page.close();
}

try {
  await startup();
  await update();
  await restart();
  await expiry();
  await ownership();
  assert.deepEqual(errors, []);
  console.log(
    "Control panel startup, service verification, boot and access checks, expiry and installed ownership passed.",
  );
} finally {
  await browser.close();
}
