import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { serve } from "../projects/disk-pilot/connector/host.mjs";
import { filled, touching } from "./layout.mjs";
import { launchWith } from "./runner.mjs";

const profile = await mkdtemp(join(tmpdir(), "jsy-disk-pilot-"));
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
  context = await launchWith(join(profile, "browser"), {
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
// The one that has just closed still fades out. It answers nothing, but it can be found for a moment.
const dialog = (page) => page.getByRole("dialog").and(page.locator("[open]"));
const results = (page) => page.locator("jsy-outcomes");
const row = (page, name) => page.getByRole("row").filter({ hasText: name });
const mark = (page, name) => row(page, name).getByRole("checkbox");
const record = (page, name) => row(page, name).getByRole("button");
const entry = (page, name) =>
  page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name });
const focused = (page, control) => control.and(page.locator(":focus")).waitFor();
// The list shows what the pilot accepted. Check the summary and the mark.
async function selectDisk(page, name, checked, count) {
  const field = mark(page, name);
  assert.equal(await field.isChecked(), !checked);
  await field.click();
  await text(page, `${count} selected`);
  assert.equal(await field.isChecked(), checked);
}
async function controls(page, act) {
  await button(page, "Simulation controls").click();
  await act(dialog(page));
  await button(dialog(page), "Done").click();
  await dialog(page).waitFor({ state: "hidden" });
}
async function fits(page) {
  // On a phone the work begins below one line, and the menu stays at the lower edge.
  const frame = await page.evaluate(() => {
    const shell = document.querySelector(".jsy-shell");
    if (innerWidth > 600) return null;
    const menu = shell.querySelector(".jsy-navigation--bottom").getBoundingClientRect();
    const parts = [...shell.querySelectorAll(".jsy-shell__header :is(h1, button)")];
    const boxes = parts.map((node) => node.getBoundingClientRect());
    return {
      lines: Math.max(...boxes.map((box) => box.top)) < Math.min(...boxes.map((b) => b.bottom)),
      menu: Math.abs(menu.bottom - innerHeight) <= 1,
    };
  });
  if (frame) assert.deepEqual(frame, { lines: true, menu: true });
  // The parts of a page keep their distance, and one button at most is filled.
  assert.deepEqual(await touching(page), []);
  assert.ok((await filled(page)).length <= 1, `${await filled(page)}`);
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth &&
        [...document.querySelectorAll("dialog[open]")].every(
          (d) =>
            d.scrollWidth <= d.clientWidth &&
            d.scrollHeight <= d.clientHeight + 1 &&
            d.querySelector("footer").getBoundingClientRect().bottom <= innerHeight + 1,
        ),
    ),
  );
}
// A reopened window asks for late answers. That changes the history, and a reset only applies to the
// history that it was opened for.
async function settled(page) {
  const waiting = async () =>
    (await stored(page)).attempts.some((a) => a.rows.some((row) => row.result === "pending"));
  for (let i = 0; (await waiting()) && i < 90; i++) await page.waitForTimeout(100);
  assert.equal(await waiting(), false);
}
async function reset(page) {
  await button(page, "Simulation controls").click();
  await button(page, "Reset simulation").click();
  await button(page, "Clear history and reset").click();
  await text(page, "4 available");
}
/** A change counts as saved only some time after the browser wrote it. */
async function slowDisk(page, wait) {
  await page.evaluate((wait) => {
    const own = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, "oncomplete");
    Object.defineProperty(IDBTransaction.prototype, "oncomplete", {
      ...own,
      set(act) {
        const late = (event) => setTimeout(() => act.call(this, event), wait);
        own.set.call(this, this.mode === "readwrite" ? late : act);
      },
    });
  }, wait);
}
/** A change stays on its way to the disk until the result of this is called. */
async function holdDisk(page) {
  await page.evaluate(() => {
    const { prototype } = IDBTransaction;
    const own = Object.getOwnPropertyDescriptor(prototype, "oncomplete");
    const free = Promise.withResolvers();
    window.letDiskGoOn = () => {
      Object.defineProperty(prototype, "oncomplete", own);
      free.resolve();
    };
    Object.defineProperty(prototype, "oncomplete", {
      ...own,
      set(act) {
        const late = (event) => void free.promise.then(() => act.call(this, event));
        own.set.call(this, this.mode === "readwrite" ? late : act);
      },
    });
  });
  return () => page.evaluate(() => window.letDiskGoOn());
}
/** Somebody confirms while another change is still being saved. It is about facts that are old then. */
async function confirmsTooEarly(page, review, confirm) {
  const before = await requests(page);
  const goOn = await holdDisk(page);
  await controls(page, (d) => box(d, "Return an unrelated receipt").check());
  await button(page, review).click();
  await button(page, confirm).click();
  await dialog(page).waitFor({ state: "hidden" });
  await goOn();
  await text(page, "Nothing was connected");
  assert.deepEqual(await requests(page), before);
  await button(page, "Close Nothing was connected").click();
  await controls(page, (d) => box(d, "Return an unrelated receipt").uncheck());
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
  const delta = record(page, "Delta");
  assert.ok(await installed(delta, "jsy-scoped-selection", "JsyScopedSelection"));
  const review = button(page, "Review connection");
  assert.ok(await installed(review, "button", "JsyButton"));
  await review.click();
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
  await button(dialog(page), "Cancel").click();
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
  await text(page, "3 selected");
  await fits(page);
  await controls(page, (d) => box(d, "Interrupt after the next commit").check());
  const targets = ["Atlas", "Beacon", "Cinder"];
  for (const [i, name] of targets.entries()) await selectDisk(page, name, false, 2 - i);
  assert.ok(await button(page, "Review connection").isDisabled());
  for (const [i, name] of targets.entries()) await selectDisk(page, name, true, i + 1);
  await record(page, "Delta").click();
  await text(page.getByRole("region", { name: "Delta", exact: true }), "NV-407");
  await page.keyboard.press("Escape");
  await focused(page, record(page, "Delta"));
  const filter = page.getByRole("searchbox");
  await filter.fill("Atlas");
  await text(page, "3 selected, 2 not shown");
  await button(page, "Clear those not shown").click();
  await text(page, "1 selected");
  await filter.fill("");
  await record(page, "Delta").waitFor();
  await button(page, "Select all shown").click();
  await text(page, "4 selected");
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
  await text(
    page,
    "Disk released. First check the receipts of the other disks and solve any identity conflict.",
  );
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
  // On a slow disk the change is still being saved when the next button is pressed. The press waits.
  await slowDisk(page, 700);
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
  await button(dialog(page), "Cancel").click();
  assert.deepEqual(await requests(page), saved);
  await confirmsTooEarly(page, "Review retry", "Retry connection");
  // A retry that somebody asked for takes the choice with it, so they choose again.
  await box(page, "Select for retry Beacon").check();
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
  // Both pages have an address. A tap, Back and a reload lead to them.
  await entry(page, "Disks").tap();
  await focused(page, page.getByRole("heading", { name: "Disks" }));
  await page.reload();
  await text(page, "Disks");
  assert.equal(await results(page).count(), 0);
  await page.goBack();
  await text(page, "4 requests recorded");
  await reset(page);
  await fits(page);
  await record(page, "Delta").tap();
  await button(page, "Back to the list").tap();
  await focused(page, record(page, "Delta"));
  await button(page, "Review connection").tap();
  await dialog(page).waitFor();
  await fits(page);

  const other = await context.newPage();
  await other.goto(origin);
  await controls(other, (d) => button(d, "Add duplicate").click());
  await text(dialog(page), "The facts changed while this was open. Close it and review again.");
  await button(page, "Close Another window changed the history").tap();
  assert.ok(await button(page, "Connect read-only").isDisabled());
  await button(dialog(page), "Cancel").tap();
  assert.deepEqual(await requests(page), []);
  await button(page, "Review connection").tap();
  await text(dialog(page), "NV-306 · VOL-93C6");
  assert.ok(await button(page, "Connect read-only").isDisabled());
  await button(dialog(page), "Cancel").tap();
  await other.close();
  await controls(page, async (d) => {
    await fits(page);
    await button(d, "Remove duplicate").tap();
  });
  await text(page, "4 available");
  await confirmsTooEarly(page, "Review connection", "Connect read-only");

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
  await Promise.any([page, second].map((p) => entry(p, "History 1 attempt").waitFor()));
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
  await settled(page);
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
