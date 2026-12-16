import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { chromium } from "playwright";
import { assertPublicFile } from "../scripts/privacy.mjs";

const origin = "http://127.0.0.1:4200";
const local = process.env.PATH.split(delimiter)
  .map((dir) => join(dir, "chromium-browser"))
  .find((path) => existsSync(path));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (process.env.GITHUB_ACTIONS ? undefined : local),
});
const errors = [];

async function consumer(build, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, ...options });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) errors.push(message.text());
  });
  const base = `dist/${build}/browser`;
  const files = new Set(await readdir(base, { recursive: true }));
  for (const name of files) {
    if (/\.(?:html|css|js|ts)$/.test(name)) {
      assertPublicFile(name, await readFile(join(base, name)));
    }
  }
  const requests = new Set();
  // Only serve the built consumer. Neither a checkout nor a CSS guide server can satisfy a request.
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.slice(1);
    const file = ["", "buttons", "dialogs", "fields", "start"].includes(path) ? "index.html" : path;
    if (url.origin !== origin || !files.has(file)) {
      errors.push(url.href);
      return route.abort();
    }
    requests.add(file);
    return route.fulfill({ path: join(base, file) });
  });
  return { page, requests };
}

const angular = (page) => page.locator('section[aria-label="Angular"]');
const native = (page) => page.locator('section[aria-label="Native HTML"]');
const button = (root, name) => root.getByRole("button", { name, exact: true });
const focused = (loc) => loc.evaluate((el) => el === document.activeElement);

async function fits(page) {
  await page.evaluate(() => document.fonts.ready);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    0,
    page.url(),
  );
  assert.equal(
    await page.locator("vite-error-overlay,webpack-dev-server-client-overlay").count(),
    0,
  );
}

async function visit(page, path, title) {
  await page.goto(`${origin}/${path}`);
  await page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();
  assert.equal(await page.title(), `${title} · JSY Angular`);
  assert.equal(page.url(), `${origin}/${path || "dialogs"}`);
  await fits(page);
}

async function styles(locator) {
  return locator.evaluate((element) => {
    const css = getComputedStyle(element);
    return [
      "fontSize",
      "lineHeight",
      "backgroundColor",
      "color",
      "border",
      "borderRadius",
      "padding",
      "minHeight",
      "display",
    ].map((property) => css[property]);
  });
}

async function expectOwner(locator, name) {
  assert.ok(
    await locator.evaluate((node, expected) => {
      return window.ng
        .getDirectives(node)
        .some((d) => d instanceof window.installedDirectives[expected]);
    }, name),
    `Missing installed ${name}`,
  );
}

async function ownership() {
  const { page } = await consumer("audit");
  await visit(page, "dialogs", "Dialogs");
  const opener = button(angular(page), "Edit title");
  await expectOwner(opener, "JsyButton");
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expectOwner(dialog, "JsyDialog");
  const save = button(dialog, "Save title");
  await expectOwner(save, "JsyButton");
  await dialog.evaluate((element) => {
    const directive = window.ng
      .getDirectives(element)
      .find((d) => d instanceof window.installedDirectives.JsyDialog);
    window.events = [];
    directive.closeRequested.subscribe((reason) => window.events.push(reason));
    directive.closed.subscribe(() => window.events.push("closed"));
  });
  await dialog.locator("input").fill("Unsaved");
  await page.keyboard.press("Escape");
  await button(dialog, "Discard changes").waitFor();
  await button(dialog, "Keep editing").click();
  assert.ok(await focused(dialog.locator("input")));
  await button(dialog, "Cancel").click();
  assert.deepEqual(await page.evaluate(() => window.events), ["cancel", "button"]);
  await opener.evaluate((element) => element.replaceWith(element.cloneNode(true)));
  await button(dialog, "Discard changes").click();
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await focused(angular(page).locator("h3")));
  assert.deepEqual(await page.evaluate(() => window.events), ["cancel", "button", "closed"]);

  await visit(page, "buttons", "Buttons");
  const action = button(angular(page), "Save for later");
  await expectOwner(action, "JsyButton");
  // A hand-written substitute still submits the form and looks identical. Ownership must fail.
  const before = await styles(action);
  await action.evaluate((element) => {
    const copy = document.createElement("button");
    copy.className = element.className;
    copy.textContent = element.textContent;
    copy.type = "submit";
    element.replaceWith(copy);
  });
  assert.deepEqual(await styles(action), before);
  await assert.rejects(expectOwner(action, "JsyButton"), /Missing installed JsyButton/);
  await action.click();
  await angular(page).getByText("Saved to reading list").waitFor();

  await visit(page, "fields", "Labelled fields");
  await expectOwner(button(angular(page), "Check title"), "JsyButton");
  await expectOwner(button(angular(page), "Clear"), "JsyButton");
  await page.close();
}

async function edit(page, root) {
  const open = button(root, "Edit title");
  await open.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Edit report title" });
  await dialog.waitFor();
  const field = dialog.getByRole("textbox", { name: /Report title/ });
  assert.ok(await focused(field));
  assert.ok(await button(dialog, "Save title").isDisabled());
  await page.keyboard.press("Tab");
  assert.ok(await focused(button(dialog, "Cancel")));
  await page.keyboard.press("Shift+Tab");
  assert.ok(await focused(field));
  await field.fill("Evening observations");
  await page.keyboard.press("Escape");
  await button(dialog, "Discard changes").waitFor();
  assert.equal(await field.inputValue(), "Evening observations");
  await button(dialog, "Keep editing").click();
  assert.ok(await focused(field));
  assert.equal(await field.inputValue(), "Evening observations");
  await button(dialog, "Save title").click();
  await dialog.locator('[aria-busy="true"]:disabled').waitFor();
  await page.keyboard.press("Escape");
  await button(dialog, "Retry").waitFor();
  assert.equal(await field.inputValue(), "Evening observations");
  assert.ok(await dialog.getByText(/Save failed/).isVisible());
  assert.equal(await root.locator("h3").textContent(), "Harbour observations");
  await button(dialog, "Retry").press("Space");
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await root.locator("h3").textContent(), "Evening observations");
  assert.ok(await focused(open));
  await open.click();
  await field.fill("Discard this title");
  await button(dialog, "Cancel").click();
  await button(dialog, "Discard changes").click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await root.locator("h3").textContent(), "Evening observations");
  assert.ok(await focused(open));
}

async function controls(page) {
  await page.clock.install();
  await visit(page, "", "Dialogs");
  assert.deepEqual(
    await styles(button(native(page), "Edit title")),
    await styles(button(angular(page), "Edit title")),
  );
  const divider = await page
    .locator("guide-comparison > section")
    .last()
    .evaluate((el) => getComputedStyle(el).borderTopWidth);
  assert.equal(divider, "0px");
  await edit(page, native(page));
  assert.equal(await angular(page).locator("h3").textContent(), "Harbour observations");
  await edit(page, angular(page));
  await page.getByRole("link", { name: "Buttons", exact: true }).click();
  await page.waitForURL(`${origin}/buttons`);
  await page.getByRole("heading", { level: 1, name: "Buttons" }).waitFor();
  // Complete navigation, then hold the simulated response until both the busy
  // state and an independent disable request have actually been observed.
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  for (const scope of [native(page), angular(page)]) {
    const action = button(scope, "Save for later");
    await action.focus();
    assert.ok(await focused(action));
    await page.keyboard.press("Space");
    await page.clock.runFor(50);
    await scope.locator("[aria-busy=true]:disabled").waitFor();
    await scope.getByRole("checkbox").check();
    await page.clock.runFor(1000);
    const remove = button(scope, "Remove from list");
    await remove.waitFor();
    assert.ok(await remove.isDisabled());
    await scope.getByRole("checkbox").uncheck();
    await page.clock.runFor(50);
    assert.ok(await remove.isEnabled());
    await remove.press("Enter");
    await page.clock.runFor(1000);
    await action.waitFor();
  }
  await page.clock.resume();
  await page.getByRole("link", { name: "Labelled fields", exact: true }).click();
  for (const scope of [native(page), angular(page)]) {
    const field = scope.getByRole("textbox", { name: "Report title" });
    await button(scope, "Check title").click();
    await scope.getByRole("alert").waitFor();
    assert.ok(await focused(field));
    assert.equal(await field.getAttribute("aria-invalid"), "true");
    assert.equal((await field.getAttribute("aria-describedby")).split(" ").length, 2);
    await field.fill("New title");
    await scope.getByRole("alert").waitFor({ state: "hidden" });
    assert.equal((await field.getAttribute("aria-describedby")).split(" ").length, 1);
    await field.press("Enter");
    await scope.getByText("Title accepted.").waitFor();
    await button(scope, "Clear").click();
    assert.equal(await field.inputValue(), "");
    await scope.getByText("Title accepted.").waitFor({ state: "hidden" });
  }
  await page.goBack();
  await page.locator('a[aria-current=page][href="/buttons"]').waitFor();
  await page.goForward();
  await page.locator('a[aria-current=page][href="/fields"]').waitFor();
  await page.getByRole("link", { name: "JSY Angular" }).click();
  await button(angular(page), "Edit title").waitFor();
}

async function documentation(page) {
  const fixtures = [
    ["dialogs", "Dialogs"],
    ["buttons", "Buttons"],
    ["fields", "Labelled fields"],
  ];
  for (const [path, title] of fixtures) {
    await visit(page, path, title);
    for (const [scope, file] of [
      [native(page), "native"],
      [angular(page), "angular"],
    ]) {
      await scope.locator("summary").click();
      const names = [`${file}.html`, file === "angular" ? "angular.ts" : "native.js"];
      for (const [index, name] of names.entries()) {
        const code = scope.locator("pre code").nth(index);
        await code.waitFor();
        assert.equal(
          await code.textContent(),
          await readFile(`projects/docs/src/examples/${path}/${name}`, "utf8"),
        );
      }
    }
    await button(angular(page), "Copy angular.html").click();
    await angular(page).getByText("Copied angular.html", { exact: true }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      await angular(page).locator("pre code").first().textContent(),
    );
    assert.equal(
      await page.getByRole("link", { name: /Local CSS reference/ }).getAttribute("href"),
      `http://127.0.0.1:4201/${path}.html`,
    );
    await fits(page);
  }
  await visit(page, "start", "Getting started");
  await page.locator("input[name=appearance]").nth(1).check();
  await page.locator("#theme-violet").check();
  await page.locator("input[name=density]").last().check();
  await page.locator("select").selectOption("125");
  await page.locator('guide-app[data-jsy-scale="125"]').waitFor();
  await page.reload();
  await page
    .locator(
      'guide-app[data-jsy-appearance=dark][data-jsy-theme=violet][data-jsy-density=compact][data-jsy-scale="125"]',
    )
    .waitFor();
  const compact = page.locator("main [data-jsy-density=compact] a");
  const regular = page.getByRole("link", { name: "Try the report editor" });
  const before = await styles(compact);
  assert.deepEqual(before, await styles(regular));
  await page.locator("input[name=density]").first().check();
  // A checked native radio precedes the render of the accepted guide setting.
  await page.locator("guide-app[data-jsy-density=regular]").waitFor();
  assert.deepEqual(await styles(compact), before);
  const height = (link) => link.evaluate((el) => parseFloat(getComputedStyle(el).minHeight));
  assert.ok((await height(regular)) > (await height(compact)));
  await button(page, "Reset").click();
  await page
    .locator(
      'guide-app[data-jsy-appearance=light][data-jsy-theme=blue][data-jsy-density=regular][data-jsy-scale="100"]',
    )
    .waitFor();
  assert.equal(await page.locator("select").inputValue(), "100");
}

async function narrow() {
  const { page } = await consumer("docs", {
    viewport: { width: 320, height: 710 },
    hasTouch: true,
    forcedColors: "active",
    reducedMotion: "reduce",
  });
  await visit(page, "dialogs", "Dialogs");
  await button(page, "Display").tap();
  await page.locator("select").selectOption("200");
  await page.locator('guide-app[data-jsy-scale="200"]').waitFor();
  await button(page, "Display").tap();
  await page.locator("guide-display").waitFor({ state: "hidden" });
  for (const name of ["Dialogs", "Buttons", "Labelled fields", "Getting started"]) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await button(page, "Browse").tap();
    await page.getByRole("link", { name, exact: true }).tap();
    await page.locator("nav").waitFor({ state: "hidden" });
    await page.getByRole("heading", { level: 1, name }).waitFor();
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
      for (const d of document.querySelectorAll("details")) d.open = true;
    });
    if (name !== "Getting started") await angular(page).locator("pre code").first().waitFor();
    await fits(page);
    if (name === "Dialogs") {
      await button(angular(page), "Edit title").tap();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
      await button(dialog, "Cancel").tap();
      await dialog.waitFor({ state: "hidden" });
      assert.ok(await focused(button(angular(page), "Edit title")));
    }
  }
  await page.close();
}

async function selective() {
  const { page, requests } = await consumer("button");
  await page.goto(origin);
  const control = page.locator("button");
  await control.waitFor();
  assert.equal(await control.textContent(), "Count 0");
  assert.deepEqual(
    requests,
    new Set(["index.html", "main.js", "css/foundation.css", "css/components/button.css"]),
  );
  await control.click();
  await button(page, "Count 1").press("Space");
  await button(page, "Count 2").waitFor();
  assert.ok(await control.isDisabled());
  await control.evaluate((el) => el.click());
  assert.equal(await control.textContent(), "Count 2");
  const code = await readFile("dist/button/browser/main.js", "utf8");
  assert.match(code, /jsyButton/);
  assert.doesNotMatch(code, /jsyDialog|closeRequested|showModal|jsy-field|guide-app/);
  const stats = JSON.parse(await readFile("dist/button/browser-stats.json", "utf8"));
  const inputs = Object.keys(stats.outputs["main.js"].inputs).join("\n");
  assert.match(inputs, /node_modules\/@24vlh\/jsy-angular\//);
  assert.doesNotMatch(
    inputs,
    /node_modules\/@angular\/(?:forms|router)\/|projects\/jsy-angular\/src/,
  );
  await page.close();

  const { page: full } = await consumer("docs");
  await visit(full, "dialogs", "Dialogs");
  await button(angular(full), "Edit title").click();
  const parts = ["dialog:modal", "dialog:modal input", "dialog:modal button[type=submit]"];
  const measure = () => Promise.all(parts.map((sel) => styles(full.locator(sel))));
  const before = await measure();
  await full.evaluate(async () => {
    const all = document.querySelector('[href="/css/all.css"]');
    for (const file of [
      "foundation",
      "components/button",
      "components/dialog",
      "components/field",
    ]) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `/css/${file}.css`;
      const ready = new Promise((resolve, reject) => {
        link.onload = resolve;
        link.onerror = reject;
      });
      all.before(link);
      await ready;
    }
    all.remove();
  });
  assert.deepEqual(await measure(), before);
  await full.close();
}

try {
  await ownership();
  console.log("Installed ownership and markup replacement passed.");
  const { page } = await consumer("docs", { permissions: ["clipboard-read", "clipboard-write"] });
  await controls(page);
  await documentation(page);
  await page.close();
  console.log("Native and Angular controls, recovery, navigation, settings and copies passed.");
  await narrow();
  await selective();
  assert.deepEqual(errors, []);
  console.log("Touch, narrow RTL, 200% text, selective CSS and isolated button passed.");
} finally {
  await browser.close();
}
