import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { assertPublicFile } from "../scripts/privacy.mjs";
import { filled, touching } from "./layout.mjs";
import { accessChecks } from "./panel-access.browser.mjs";
import { profileChecks } from "./panel-profile.browser.mjs";
import { trustChecks } from "./panel-trust.browser.mjs";
import { launch } from "./runner.mjs";

const origin = "http://127.0.0.1:4212";
const browser = await launch();
const errors = [];
async function open({ build = "panel-pilot", start = "normal", clock = false, ...options } = {}) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, ...options });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) errors.push(message.text());
  });
  const base = join("dist", build, "browser");
  const files = new Set(
    (await readdir(base, { recursive: true })).map((name) => name.replaceAll("\\", "/")),
  );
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
/** The menu leads to every page. Its links stay in view, wide and on a phone. */
const entry = (page, name) =>
  page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name, exact: true });
const go = async (page, name) => {
  await entry(page, name).click();
  await page.locator('nav a[aria-current="page"]', { hasText: name }).waitFor();
};
const follow = (page, name) => page.getByRole("link", { name, exact: true }).click();
const text = (page, value) => page.getByText(value, { exact: true }).first().waitFor();
// A question of JsyConfirm is an alert dialog.
// The one that has just closed still fades out, and its buttons can be found for a moment.
const dialog = (page) => page.locator("dialog[open]");
const relay = (page) => page.getByRole("region", { name: "Relay service" });
const version = async (page, expected) => {
  await relay(page).waitFor();
  assert.equal(await relay(page).locator("dd").first().innerText(), expected);
};
async function fits(page) {
  await page.evaluate(() => document.fonts.ready);
  assert.ok(
    await page.evaluate(() => {
      const page = document.documentElement;
      return page.scrollWidth <= page.clientWidth;
    }),
  );
  // On a phone the work begins below one line, and the menu stays at the lower edge.
  const frame = await page.evaluate(() => {
    const header = document.querySelector(".jsy-shell__header");
    if (!header || innerWidth > 600 || document.body.dataset.jsyScale === "200") return null;
    const menu = document.querySelector(".jsy-navigation--bottom").getBoundingClientRect();
    const parts = [...header.querySelectorAll("h1, button")].map((n) => n.getBoundingClientRect());
    return {
      lines: Math.max(...parts.map((box) => box.top)) < Math.min(...parts.map((box) => box.bottom)),
      menu: Math.abs(menu.bottom - innerHeight) <= 1,
    };
  });
  if (frame) assert.deepEqual(frame, { lines: true, menu: true });
  // The parts of a page keep their distance, and one button at most is filled.
  assert.deepEqual(await touching(page), []);
  assert.ok((await filled(page)).length <= 1, `${await filled(page)}`);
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
async function simulate(page, scenario, blocker = "none", action = "Read report", fault = "none") {
  await click(page, "Simulation controls");
  await dialog(page).getByLabel("Next report").selectOption(scenario);
  await dialog(page).getByLabel("Update compatibility").selectOption(blocker);
  if (fault !== "none") await dialog(page).getByLabel("Change proposal").selectOption(fault);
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
  // What needs a decision is in view at once, on a small laptop and on a phone.
  const place = () =>
    button(page, "Review update").evaluate((node) => {
      const menu = document.querySelector(".jsy-navigation--bottom").getBoundingClientRect();
      const edge = menu.bottom >= innerHeight - 1 ? menu.top : innerHeight;
      return node.getBoundingClientRect().bottom <= edge;
    });
  for (const [width, height] of [
    [1366, 620],
    [390, 700],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(await place(), `Review update is out of view at ${width} pixels`);
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  assert.deepEqual(await filled(page), ["Review update"]);
  await click(page, "Pause");
  await click(page, "Refresh report");
  await text(page, "Paused, 1 new line");
  assert.equal(await page.locator(".jsy-log__entry").count(), 1);
  await click(page, "Follow again");
  await text(page, "New lines appear as they arrive");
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
  await text(page, "The update is running. The last report still said 2.4.0.");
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
  await click(dialog(page), "Cancel");
  await text(page, "Report expired");
  assert.equal(await page.locator(".jsy-metric--warning").count(), 3);
  await click(page, "Refresh report");
  await text(page, "Connected");
  await click(page, "Review update");
  assert.ok(await button(dialog(page), "Install update").isEnabled());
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

async function install(page) {
  await click(page, "Review update");
  await click(page, "Install update");
  await click(page, "Check version");
  await text(page, "Relay is still running 2.4.0. Check again for 2.5.0.");
  await click(page, "Check version");
  await text(page, "Relay 2.5.0 verified on GW-07.");
}

async function recovery() {
  const page = await open({ start: "interrupted" });
  await text(page, "Release interrupted");
  assert.ok(await button(page, "Review update").isDisabled());
  assert.ok(await button(page, "Review restart").isEnabled());
  await click(page, "Release details");
  await text(page, "GW-07 · Relay");
  assert.ok(await button(page, "Review update").isDisabled());
  assert.equal(await relay(page).locator("jsy-review").count(), 0);
  await click(page, "Check recovery");
  await text(page, "Repair in progress");
  assert.ok(await button(page, "Review restart").isDisabled());
  await simulate(page, "stale");
  await text(page, "Workspace unavailable");
  await click(page, "Reconnect");
  await text(page, "Update available");
  assert.ok(await button(page, "Review update").isEnabled());
  await simulate(page, "advisory");
  await text(page, "Release warning");
  await click(page, "Review update");
  await click(page, "Install update");
  await simulate(page, "interrupted");
  await text(page, "Release interrupted");
  await page.reload();
  await text(page, "Repair in progress");
  await version(page, "2.4.0");
  assert.equal(await page.locator("jsy-review").count(), 0);
  await click(page, "Check recovery");
  await text(page, "Relay is still running 2.4.0. Check again for 2.5.0.");
  await click(page, "Check version");
  await text(page, "Relay 2.5.0 verified on GW-07.");
  await page.close();
}

async function decisions() {
  const page = await open();
  for (const fault of ["action", "target", "session", "revision", "direct", "origin"]) {
    await simulate(page, "normal", "none", "Read report", fault);
    await text(page, "Proposal rejected");
    assert.equal(await page.locator("jsy-review").count(), 0);
    assert.ok(await button(page, "Review update").isDisabled());
    assert.ok(await button(page, "Review restart").isDisabled());
    assert.equal(await dialog(page).count(), 0);
  }
  await click(page, "Refresh report");
  await text(page, "Update available");
  await click(page, "Review update");
  await dialog(page).waitFor();
  await page.keyboard.press("Escape");
  await page.locator("jsy-review button:focus").waitFor();
  await version(page, "2.4.0");
  await page.close();
}

async function rollback() {
  const page = await open({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    colorScheme: "dark",
  });
  await install(page);
  await page.reload();
  await button(page, "Review rollback").tap();
  await dialog(page).waitFor();
  assert.match(await dialog(page).innerText(), /Reverse Relay update #1/);
  await fits(page);
  await page.keyboard.press("Escape");
  await page.locator("jsy-review button:focus").waitFor();
  await version(page, "2.5.0");
  await simulate(page, "normal", "none", "Read report", "origin");
  await text(page, "Proposal rejected");
  assert.equal(await button(page, "Review rollback").count(), 0);
  await click(page, "Refresh report");
  await button(page, "Review rollback").tap();
  await button(page, "Restore 2.4.0").tap();
  await text(page, "The rollback of update #1 is running. The last report still said 2.5.0.");
  await simulate(page, "unrelated");
  await text(page, "Verification interrupted");
  await click(page, "Reconnect");
  await text(page, "Relay is still running 2.5.0. Check again for 2.4.0.");
  await click(page, "Release details");
  await page.getByText(/rollback applied/).waitFor();
  await simulate(page, "held");
  await version(page, "2.5.0");
  assert.equal(await page.locator("jsy-review").count(), 0);
  await fits(page);
  await page.reload();
  await text(page, "Rollback verified. Relay 2.4.0 is running after reversing update #1.");
  await version(page, "2.4.0");
  assert.ok(await button(page, "Review update").isEnabled());
  assert.equal(await button(page, "Review rollback").count(), 0);
  await page.close();
}

async function ineligible() {
  const page = await open();
  await click(page, "Review update");
  await click(page, "Install update");
  await simulate(page, "failed");
  await text(page, "Update failed");
  await version(page, "2.4.0");
  assert.equal(await button(page, "Review rollback").count(), 0);
  for (const scenario of ["irreversible", "superseded", "failed"]) {
    await simulate(page, "normal", "none", "Start over");
    await install(page);
    if (scenario === "failed") {
      await click(page, "Review rollback");
      await click(page, "Restore 2.4.0");
    }
    await simulate(page, scenario);
    await text(page, "Rollback unavailable");
    await version(page, "2.5.0");
    assert.equal(await button(page, "Review rollback").count(), 0);
    await page.reload();
    await text(page, "Rollback unavailable");
    assert.equal(await button(page, "Review rollback").count(), 0);
  }
  await page.close();
}

async function earlierSession() {
  const page = await open();
  await click(page, "Review update");
  await click(page, "Install update");
  await button(page, "Check version").waitFor();
  // The earlier pilot persisted the accepted command without a package job.
  await page.evaluate(() => {
    const key = "gateway-simulation-v1";
    const { last, pending } = JSON.parse(sessionStorage.getItem(key));
    delete last.release;
    delete pending.original;
    sessionStorage.setItem(key, JSON.stringify({ last, pending }));
  });
  await page.reload();
  await text(page, "Relay is still running 2.4.0. Check again for 2.5.0.");
  await click(page, "Check version");
  await text(page, "Relay 2.5.0 verified on GW-07.");
  await click(page, "Review rollback");
  await click(page, "Restore 2.4.0");
  await button(page, "Check restored version").waitFor();
  await page.evaluate(() => {
    const key = "gateway-simulation-v1";
    const record = JSON.parse(sessionStorage.getItem(key));
    record.job.original += 1;
    sessionStorage.setItem(key, JSON.stringify(record));
  });
  await page.reload();
  await text(page, "Workspace unavailable");
  assert.equal(await page.locator("jsy-review").count(), 0);
  await page.close();
}

async function expiredRollback() {
  const page = await open({ clock: true });
  await install(page);
  await click(page, "Review rollback");
  await dialog(page).waitFor();
  await page.clock.fastForward(91_000);
  await dialog(page).getByRole("alert").waitFor();
  assert.ok(await button(page, "Restore 2.4.0").isDisabled());
  await click(dialog(page), "Cancel");
  await click(page, "Refresh report");
  await click(page, "Review rollback");
  assert.ok(await button(dialog(page), "Restore 2.4.0").isEnabled());
  await page.close();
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
    await click(dialog(page), "Cancel");
  }
  await install(page);
  await click(page, "Review rollback");
  assert.ok(await installed(button(page, "Restore 2.4.0"), "jsy-review", "JsyReview"));
  await click(dialog(page), "Cancel");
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
  await recovery();
  await decisions();
  await rollback();
  await ineligible();
  await earlierSession();
  await expiredRollback();
  await ownership();
  const tools = { open, button, click, entry, go, follow, text, dialog, installed, fits };
  await profileChecks(tools);
  await accessChecks(tools);
  await trustChecks(tools);
  assert.deepEqual(errors, []);
  console.log(
    "Control panel startup, service verification, boot and access checks, expiry, release recovery, proposals, rollback, shared profile, sign-in, session evidence, access responsibilities, remote access and installed ownership passed.",
  );
} finally {
  await browser.close();
}
