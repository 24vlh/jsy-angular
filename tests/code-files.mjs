import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const tab = (root, name) => root.getByRole("tab", { name, exact: true });

export async function codeFlow(page) {
  const badge = page.locator("badge-source");
  const source = badge.locator("pre code");
  const message = badge.locator("output");
  const html = tab(badge, "status.html");
  const script = tab(badge, "status.js");
  const copy = button(badge, "Copy status.js");
  assert.equal(await badge.locator("pre").getAttribute("tabindex"), "0");
  assert.equal(await source.locator("#connection").count(), 0);
  assert.match(await source.textContent(), /<span id="connection"/);
  await html.press("ArrowRight");
  await badge.locator('[role="tab"][aria-selected="true"]:focus').waitFor();
  await copy.press("Enter");
  await badge.getByText("Copied status.js", { exact: true }).waitFor();
  const original = await source.textContent();
  assert.match(original, /\n\nfunction showConnection/);
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), original);
  await script.press("End");
  assert.ok(await button(badge, "Copy notes.txt").isDisabled());
  assert.equal(await message.textContent(), "");
  await tab(badge, "notes.txt").press("ArrowLeft");
  await copy.waitFor();
  await button(badge, "Wrap lines").click();
  await badge.locator("pre.jsy-code__source--scroll").waitFor();
  assert.equal(await source.textContent(), original);
  assert.equal(await badge.locator("pre").evaluate((el) => getComputedStyle(el).whiteSpace), "pre");
  const hold = async () => {
    await badge.getByRole("checkbox").check();
    await copy.click();
    await badge.getByText("Copying…").waitFor();
    await button(badge, "Release reply").waitFor();
  };
  await hold();
  await html.click();
  await button(badge, "Copy status.html").waitFor();
  await script.click();
  await copy.waitFor();
  await button(badge, "Release reply").click();
  await button(badge, "Release reply").waitFor({ state: "hidden" });
  assert.equal(await message.textContent(), "");
  assert.equal(await button(badge, "Wrap lines").getAttribute("aria-pressed"), "false");
  await hold();
  await button(badge, "Load v2").click();
  await source.filter({ hasText: "Online" }).waitFor();
  await button(badge, "Release reply").click();
  await button(badge, "Release reply").waitFor({ state: "hidden" });
  assert.equal(await message.textContent(), "");
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), original);
  await copy.click();
  await badge.getByText("Copied status.js", { exact: true }).waitFor();
  await button(badge, "Load v1").click();
  await source.filter({ hasText: "Connected" }).waitFor();
  assert.equal(await source.textContent(), original);
  assert.equal(await message.textContent(), "");

  const manual = page.locator("manual-copy");
  assert.equal(await manual.getByRole("tablist").count(), 0);
  await button(manual, "Copy export.ini").press("Enter");
  assert.equal(await manual.locator("pre").getAttribute("tabindex"), "0");
  const text = await manual.locator("pre code").textContent();
  assert.match(text, /°C\n\n\[columns\][\s\S]*\n$/);
  await page.waitForFunction((expected) => getSelection()?.toString() === expected, text);
  assert.ok(await manual.locator("code").evaluate((el) => el.contains(getSelection().anchorNode)));
  await page.keyboard.press("Control+c");
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), text);
  await page.evaluate(() => getSelection().removeAllRanges());

  // A slow provider can finish after a retry, a change of focus or a closed dialog.
  await page.evaluate(() => {
    window.writes = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: (source) =>
          new Promise((resolve, reject) => window.writes.push({ source, resolve, reject })),
      },
    });
  });
  const pair = page.locator("sample-pair");
  const send = button(pair, "Copy reading.json");
  await send.click();
  await send.click();
  await page.evaluate(() => {
    window.writes[1].reject();
    window.writes[0].resolve();
  });
  await pair.getByText(/Use your device/).waitFor();
  await page.waitForFunction(() => getSelection()?.toString() === window.writes[1].source);
  await page.evaluate(() => getSelection().removeAllRanges());
  await send.click();
  await pair.getByText("Copying…").waitFor();
  await script.focus();
  await page.evaluate(() => window.writes[2].reject());
  await pair.getByText(/Use your device/).waitFor();
  assert.ok(
    await script.evaluate((el) => document.activeElement === el && getSelection().isCollapsed),
  );
  const open = button(page, "Code for Match a reading to its type");
  await open.click();
  const dialog = page.getByRole("dialog");
  await button(dialog, "Copy sample-pair.component.html").click();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await open.click();
  await dialog.locator("pre code").waitFor();
  await page.evaluate(() => window.writes[3].resolve());
  await button(dialog, "Wrap lines").click();
  await dialog.locator("pre.jsy-code__source--scroll").waitFor();
  assert.equal(await dialog.locator("output").textContent(), "");
  await page.keyboard.press("Escape");

  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  const guide = page.locator("article > guide-implementation[entry]");
  await button(guide, "Copy sample-pair.component.html").click();
  await guide.getByText(/Use your device/).waitFor();
  await page.waitForFunction(
    (source) => getSelection().toString() === source,
    await guide.locator("pre code").textContent(),
  );
}

export async function codeEvents(page) {
  const badge = page.locator("badge-source");
  await badge.locator("jsy-code-files").evaluate((el) => {
    const viewer = window.ng.getComponent(el);
    window.changes = [];
    viewer.fileRequested.subscribe((id) => window.changes.push(id));
    viewer.wrapChanged.subscribe((value) => window.changes.push(value));
    viewer.copyRequested.subscribe(({ id, revision, source, complete }) => {
      window.changes.push({ id, revision, source });
      complete("copied");
      complete("denied");
    });
  });
  await tab(badge, "status.js").click();
  await button(badge, "Wrap lines").click();
  await button(badge, "Load v2").click();
  await badge.locator("pre code").filter({ hasText: "Online" }).waitFor();
  await button(badge, "Copy status.js").click();
  assert.deepEqual(await page.evaluate(() => window.changes), [
    "script",
    false,
    { id: "script", revision: "2", source: await badge.locator("pre code").textContent() },
  ]);
  await badge.getByText("Copied status.js").waitFor();
  const pair = page.locator("sample-pair");
  await tab(pair, "reading.ts").click();
  await button(pair, "Copy reading.ts").waitFor();
  await pair.evaluate((el) => {
    const host = window.ng.getComponent(el);
    host.files = [{ ...host.files[0], source: "" }];
    window.ng.applyChanges(host);
  });
  await pair.locator("pre:focus").waitFor();
  assert.ok(await button(pair, "Copy reading.json").isDisabled());
  await pair.evaluate((el) => {
    const host = window.ng.getComponent(el);
    host.files = [];
    window.ng.applyChanges(host);
  });
  await pair.locator('p[role="status"]:focus').waitFor();
  assert.equal(await pair.locator("pre").count(), 0);
}

export async function touchCode(page) {
  const badge = page.locator("badge-source");
  await tab(badge, "status.js").tap();
  await button(badge, "Wrap lines").tap();
  const pre = badge.locator("pre.jsy-code__source--scroll");
  await pre.waitFor();
  assert.ok(await pre.evaluate((el) => el.scrollWidth > el.clientWidth));
  await tab(badge, "status.js").press("ArrowLeft");
  assert.ok(await button(badge, "Copy notes.txt").isDisabled());
  await tab(badge, "status.html").tap();
  await button(badge, "Wrap lines").tap();
  await badge.locator("pre.jsy-code__source--numbered").waitFor();
}
