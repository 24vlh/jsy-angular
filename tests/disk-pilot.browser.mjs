import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { delimiter, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "playwright";
import { serve } from "../projects/disk-pilot/connector/host.mjs";

const local = process.env.PATH.split(delimiter)
  .map((dir) => join(dir, "chromium-browser"))
  .find((path) => existsSync(path));
const profile = await mkdtemp(resolve(".cache/disk-profile-"));
const database = join(profile, "connector.sqlite");
const commands = [];
let host;
let origin;
async function start(build, port = 0) {
  host = await serve({ output: resolve("dist", build, "browser"), database, port });
  origin = `http://127.0.0.1:${host.address().port}`;
}
async function stop() {
  if (host?.listening) await new Promise((resolve) => host.close(resolve));
}
function ledger() {
  const db = new DatabaseSync(database, { readOnly: true });
  try {
    return {
      requests: db
        .prepare("SELECT id, device, result FROM operations ORDER BY rowid")
        .all()
        .map((row) => ({ ...row })),
      connected: db
        .prepare("SELECT device FROM connections ORDER BY device")
        .all()
        .map((row) => row.device),
    };
  } finally {
    db.close();
  }
}
const errors = [];
let context;
async function launch(options = {}) {
  context = await chromium.launchPersistentContext(join(profile, "browser"), {
    executablePath: process.env.CHROMIUM_PATH || (process.env.GITHUB_ACTIONS ? undefined : local),
    viewport: { width: 1366, height: 768 },
    ...options,
  });
  context.setDefaultTimeout(9000);
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      errors.push("Unexpected network request");
      return route.abort();
    }
    if (url.pathname === "/connector") commands.push(route.request().postDataJSON().kind);
    return route.continue();
  });
  context.on("weberror", (error) => errors.push(error.error().message));
  context.on("console", (message) => {
    if (["warning", "error"].includes(message.type())) errors.push(message.text());
  });
  const page = context.pages()[0];
  await page.goto(origin);
  return page;
}

const button = (page, name) => page.getByRole("button", { name, exact: true });
const box = (page, name) => page.getByRole("checkbox", { name, exact: true });
const text = (page, value) => page.getByText(value, { exact: true }).first().waitFor();
const dialog = (page) => page.getByRole("dialog");
const results = (page) => page.locator("jsy-outcomes");
// The native change is provisional. JsyScopedSelection restores the old mark
// until Angular renders the accepted snapshot. Check both parts of that render.
async function selectDisk(page, name, checked, count) {
  const field = box(page, `Select ${name}`);
  assert.equal(await field.isChecked(), !checked);
  await field.click();
  await text(page, `${count} selected · 0 hidden`);
  assert.equal(await field.isChecked(), checked);
}
async function controls(page, act) {
  await button(page, "Simulation controls").click();
  await act(dialog(page));
  await button(page, "Done").click();
  await dialog(page).waitFor({ state: "hidden" });
}
async function fits(page) {
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll("dialog[open]")].every(
          (d) =>
            d.scrollWidth <= d.clientWidth &&
            d.scrollHeight <= d.clientHeight + 1 &&
            d.querySelector("footer").getBoundingClientRect().bottom <= innerHeight + 1,
        ),
    ),
  );
}
async function reset(page) {
  await button(page, "Simulation controls").click();
  await button(page, "Reset simulation").click();
  await button(page, "Clear history and reset").click();
  await text(page, "4 available");
}
async function requests(page) {
  const session = await stored(page);
  return session.attempts.flatMap((a) => a.rows.map((r) => r.request));
}
async function stored(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const db = indexedDB.open("disk-recovery-pilot");
        db.onsuccess = () => {
          const record = db.result
            .transaction("simulation")
            .objectStore("simulation")
            .get("session");
          record.onsuccess = () => {
            resolve(record.result);
            db.result.close();
          };
          record.onerror = () => reject(record.error);
        };
      }),
  );
}

async function installed(node, selector, name) {
  await node.waitFor();
  return node.evaluate(
    (child, [selector, name]) => {
      const host = child.closest(selector);
      if (!host) return false;
      const type = window.pilotTypes[name];
      return (
        window.ng.getComponent(host) instanceof type ||
        window.ng.getDirectives(host).some((directive) => directive instanceof type)
      );
    },
    [selector, name],
  );
}

async function audit() {
  const page = await launch();
  await reset(page);
  const inspect = button(page, "Inspect Delta");
  assert.ok(await installed(inspect, "jsy-scoped-selection", "JsyScopedSelection"));
  assert.ok(await installed(inspect, "button", "JsyButton"));
  await button(page, "Review connection").click();
  const connect = button(page, "Connect read-only");
  assert.ok(await installed(connect, "jsy-review", "JsyReview"));
  assert.ok(await installed(connect, "dialog", "JsyDialog"));
  await connect.click();
  const check = button(page, "Check receipt Cinder");
  assert.ok(await installed(check, "jsy-outcomes", "JsyOutcomes"));
  await check.click();
  await button(page, "Release Beacon").click();
  await box(page, "Select for retry Beacon").check();
  await button(page, "Review retry").click();
  const retry = button(page, "Retry connection");
  assert.ok(await installed(retry, "jsy-outcomes", "JsyOutcomes"));
  assert.ok(await installed(retry, "jsy-review", "JsyReview"));
  await button(page, "Cancel").click();
  // Identical interactive markup without Angular ownership must fail.
  await results(page).evaluate((node) => node.replaceWith(node.cloneNode(true)));
  const copy = box(page, "Select for retry Beacon");
  await copy.check();
  assert.ok(await copy.isChecked());
  assert.equal(await installed(copy, "jsy-outcomes", "JsyOutcomes"), false);
}

try {
  await start("disk-pilot");
  const port = host.address().port;
  let page = await launch();
  await text(page, "3 selected · 0 hidden");
  await fits(page);
  await controls(page, (d) => box(d, "Interrupt after the next commit").check());
  const targets = ["Atlas", "Beacon", "Cinder"];
  for (const [i, name] of targets.entries()) await selectDisk(page, name, false, 2 - i);
  assert.ok(await button(page, "Review connection").isDisabled());
  for (const [i, name] of targets.entries()) await selectDisk(page, name, true, i + 1);
  await button(page, "Inspect Delta").click();
  await text(page.locator("aside"), "NV-407");
  const filter = page.getByRole("searchbox");
  await filter.fill("Atlas");
  await text(page, "3 selected · 2 hidden");
  await button(page, "Clear hidden").click();
  await text(page, "1 selected · 0 hidden");
  await filter.fill("");
  await button(page, "Inspect Delta").waitFor();
  await button(page, "Select visible").click();
  await text(page, "4 selected · 0 hidden");
  await selectDisk(page, "Delta", false, 3);
  await filter.fill("Atlas");
  await button(page, "Review connection").press("Enter");
  await text(dialog(page), "Cinder · Hidden by filter");
  await text(dialog(page), "Beacon · Hidden by filter");
  assert.doesNotMatch(await dialog(page).innerText(), /Delta|NV-407/);
  for (const identity of ["NV-104 · VOL-81A4", "NV-205 · VOL-52B5", "NV-306 · VOL-93C6"])
    await text(dialog(page), identity);
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => document.activeElement?.textContent.trim() === "Review connection",
  );
  await button(page, "Review connection").click();
  await button(page, "Connect read-only").click();
  await text(page, "Request saved.");
  await button(page, "Check saved requests").waitFor();
  assert.deepEqual(commands, ["interrupt"]);
  const saved = await requests(page);
  assert.deepEqual((await stored(page)).receipts, []);
  const committed = ledger();
  assert.deepEqual(
    committed.requests.map((r) => r.id),
    saved.map((r) => r.id),
  );
  assert.deepEqual(committed.connected, ["NV-104", "NV-306"]);
  assert.equal(saved.length, 3);
  assert.equal(await page.getByText("Awaiting confirmation", { exact: true }).count(), 3);
  assert.equal(await page.getByRole("progressbar").count(), 0);
  await context.close();

  // Restart the host and Chromium. The interrupted connector already exited.
  await stop();
  await start("disk-pilot", port);
  page = await launch();
  await text(page, "3 requests recorded");
  for (const status of ["Connected", "Refused", "Unconfirmed"]) await text(results(page), status);
  assert.deepEqual(commands, ["interrupt", "read"]);
  assert.deepEqual(ledger(), committed);
  assert.equal((await stored(page)).receipts.length, 2);
  assert.deepEqual(await requests(page), saved);
  await button(page, "Release Beacon").click();
  await text(page, "Disk released. Resolve outstanding replies and identity conflicts first.");
  for (const [inject, correct] of [
    ["Add duplicate", "Remove duplicate"],
    ["Replace with NV-906", "Restore NV-306"],
  ]) {
    await controls(page, (d) => button(d, inject).click());
    await text(page, "Cinder · Identity conflict");
    await page.reload();
    await text(page, "Cinder · Identity conflict");
    assert.equal(await button(page, "Check receipt Cinder").count(), 0);
    assert.equal(await results(page).getByRole("checkbox").count(), 0);
    await controls(page, (d) => button(d, correct).click());
    await button(page, "Check receipt Cinder").waitFor();
  }
  const foreign = "Return an unrelated receipt";
  await controls(page, (d) => box(d, foreign).check());
  await button(page, "Check receipt Cinder").click();
  await text(
    page,
    "Receipt rejected. In Simulation controls, clear “Return an unrelated receipt”.",
  );
  assert.equal(await results(page).getByRole("checkbox").count(), 0);
  await controls(page, (d) => box(d, foreign).uncheck());
  await button(page, "Check receipt Cinder").click();
  await text(page, "Receipt matched the original request. No second request sent.");
  assert.deepEqual(await requests(page), saved);
  assert.equal(await results(page).getByRole("checkbox").count(), 1);
  await box(page, "Select for retry Beacon").check();
  await button(page, "Review retry").click();
  await text(dialog(page), "NV-205 · VOL-52B5");
  assert.doesNotMatch(await dialog(page).innerText(), /Atlas|Cinder|Delta/);
  await button(page, "Cancel").click();
  assert.deepEqual(await requests(page), saved);
  await controls(page, (d) => box(d, "Interrupt after the next commit").check());
  await button(page, "Review retry").click();
  await button(page, "Retry connection").click();
  await button(page, "Check saved requests").click();
  await text(page, "Retry of Attempt 1");
  await text(results(page).first(), "Connected");
  const final = ledger();
  assert.deepEqual(final.connected, ["NV-104", "NV-205", "NV-306"]);
  assert.equal(final.requests.length, 4);
  assert.deepEqual(
    commands.filter((k) => k === "submit" || k === "interrupt"),
    ["interrupt", "interrupt"],
  );
  const after = await requests(page);
  assert.deepEqual(after.slice(0, 3), saved);
  assert.equal(after.length, 4);
  assert.equal(after[3].device, "NV-205");
  await context.close();

  page = await launch({
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    colorScheme: "dark",
  });
  await text(page, "4 requests recorded");
  assert.deepEqual(await requests(page), after);
  assert.equal(await results(page).count(), 2);
  assert.equal(await results(page).getByRole("checkbox").count(), 0);
  await fits(page);
  await reset(page);
  await fits(page);
  await button(page, "Inspect Delta").tap();
  await button(page, "Back to disks").tap();
  assert.ok(await button(page, "Inspect Delta").evaluate((b) => document.activeElement === b));
  await button(page, "Review connection").tap();
  await dialog(page).waitFor();
  await fits(page);

  const other = await context.newPage();
  await other.goto(origin);
  await controls(other, (d) => button(d, "Add duplicate").click());
  await text(dialog(page), "The disks or selection changed. Cancel and review again.");
  assert.ok(await button(page, "Connect read-only").isDisabled());
  await button(page, "Cancel").tap();
  assert.deepEqual(await requests(page), []);
  await button(page, "Review connection").tap();
  await text(dialog(page), "NV-306 · VOL-93C6");
  assert.ok(await button(page, "Connect read-only").isDisabled());
  await button(page, "Cancel").tap();
  await other.close();
  await controls(page, async (d) => {
    await fits(page);
    await button(d, "Remove duplicate").tap();
  });
  await text(page, "4 available");

  // Prohibit a second submission even if live notifications are unavailable.
  await context.addInitScript(() => {
    Object.defineProperty(window, "BroadcastChannel", { value: undefined });
  });
  await page.reload();
  const second = await context.newPage();
  await second.goto(origin);
  await Promise.all([page, second].map((p) => button(p, "Review connection").click()));
  await Promise.all(
    [page, second].map((p) => button(p, "Connect read-only").evaluate((b) => b.click())),
  );
  await Promise.any([page, second].map((p) => text(p, "History (1)")));
  await Promise.any([page, second].map((p) => text(p, "3 requests recorded")));
  assert.equal((await requests(page)).length, 3);
  await second.close();
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await page.reload();
  await text(page, "History unavailable");
  assert.equal(await button(page, "Review connection").count(), 0);
  await context.close();
  // Close the client after the real host replies but before the browser receives
  // the response. Leave the intercepted reply undelivered when Chromium exits.
  page = await launch();
  await reset(page);
  const accepted = Promise.withResolvers();
  await page.route(
    "**/connector",
    async (route) => {
      try {
        const response = await route.fetch();
        accepted.resolve(await response.json());
      } catch (error) {
        accepted.reject(error);
      }
    },
    { times: 1 },
  );
  await button(page, "Review connection").click();
  await button(page, "Connect read-only").click();
  assert.equal((await accepted.promise).status, "accepted");
  assert.deepEqual((await stored(page)).receipts, []);
  const beforeClose = ledger();
  await context.close();
  const previous = commands.length;
  page = await launch();
  await text(results(page), "Unconfirmed");
  assert.deepEqual(commands.slice(previous), ["read"]);
  assert.deepEqual(ledger(), beforeClose);
  await context.close();
  await stop();
  await start("disk-pilot-audit", port);
  await audit();
  assert.deepEqual(errors, []);
  console.log(
    "Disk pilot passed with installed packages, post-commit connector exit, browser and host restart, selective retry, stale windows and touch.",
  );
} finally {
  await context?.close();
  await stop();
  await rm(profile, { recursive: true, force: true });
}
