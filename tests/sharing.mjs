import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const radio = (root, name) => root.getByRole("radio", { name, exact: true });
const article = "https://example.org/notes/railway";
const programme = "https://example.org/watch/crossing";

async function preview(film, address) {
  const field = film.getByRole("textbox", { name: "Public address" });
  await film
    .page()
    .waitForFunction(
      (expected) => document.querySelector("#film-address")?.value === expected,
      address,
    );
  assert.equal(await field.inputValue(), address);
}

export async function sharingFlow(page) {
  const film = page.locator("film-links");
  const copy = button(film, "Copy link");
  const share = button(film, "Share");
  const output = film.locator("output");
  const cue = film.getByRole("slider");
  const copied = async (address) => {
    await preview(film, address);
    await copy.press("Enter");
    await film.getByText("Link copied.", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), address);
  };
  await copied(article);
  await radio(film, "Article").press("ArrowRight");
  await preview(film, programme);
  assert.equal(await output.textContent(), "");
  await copied(programme);
  await radio(film, "Programme").press("ArrowRight");
  await copied(`${programme}?t=84`);
  await cue.press("ArrowRight");
  await copied(`${programme}?t=85`);
  await cue.press("Home");
  await copied(`${programme}?t=0`);
  await radio(film, "Article").check();
  await preview(film, article);
  await cue.press("End");
  await copied(`${programme}?t=200`);
  assert.ok(await radio(film, "At 03:20").isChecked());

  // Simulate the device boundary. No request in this test leaves the browser.
  await page.addInitScript(() => {
    window.attempts = [];
    window.writes = [];
    window.accept = true;
    const pending = (list, value) =>
      new Promise((resolve, reject) => list.push({ value, resolve, reject }));
    Object.defineProperties(navigator, {
      canShare: { value: (data) => window.accept && !!data.url },
      share: { value: (data) => pending(window.attempts, data) },
      clipboard: { value: { writeText: (text) => pending(window.writes, text) } },
    });
  });
  await page.reload();
  await share.waitFor();
  const waitForMenu = () => film.getByText("Waiting for your device…").waitFor();
  const finish = async (i, error) => {
    await page.evaluate(
      ([i, error]) => {
        const action = window.attempts[i];
        if (error) action.reject(new DOMException("Test", error));
        else action.resolve();
      },
      [i, error],
    );
  };
  await radio(film, "At 01:24").check();
  await preview(film, `${programme}?t=84`);
  await share.press("Enter");
  await waitForMenu();
  assert.ok(await copy.isDisabled());
  assert.ok(await share.isDisabled());
  await share.evaluate((el) => el.click());
  await copy.evaluate((el) => el.click());
  assert.deepEqual(await page.evaluate(() => window.attempts.map((entry) => entry.value)), [
    { url: `${programme}?t=84`, title: "The last crossing · 01:24" },
  ]);
  await finish(0, "AbortError");
  await film.getByText("Waiting for your device…").waitFor({ state: "hidden" });
  assert.equal(await output.textContent(), "");
  assert.equal(await page.evaluate(() => window.writes.length), 0);
  assert.equal(await page.evaluate(() => window.attempts.length), 1);
  assert.ok(await share.evaluate((el) => document.activeElement === el));

  await share.click();
  await waitForMenu();
  await cue.press("ArrowRight");
  await preview(film, `${programme}?t=85`);
  await share.click();
  await waitForMenu();
  await finish(1);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  assert.equal(await output.textContent(), "Waiting for your device…");
  await finish(2, "NotAllowedError");
  await film.getByText("Sharing is unavailable. Try Copy link.").waitFor();
  assert.equal(await page.evaluate(() => window.writes.length), 0);
  await copy.click();
  await film.getByText("Copying…").waitFor();
  assert.equal(await page.evaluate(() => window.writes[0].value), `${programme}?t=85`);
  await radio(film, "Programme").check();
  await preview(film, programme);
  await radio(film, "At 01:25").check();
  await preview(film, `${programme}?t=85`);
  await page.evaluate(() => window.writes[0].resolve());
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  assert.equal(await output.textContent(), "");

  await share.click();
  await waitForMenu();
  await finish(3);
  await film.getByText("Your device accepted the request.").waitFor();
  assert.deepEqual(await page.evaluate(() => window.attempts[3].value), {
    url: `${programme}?t=85`,
    title: "The last crossing · 01:25",
  });
  await page.evaluate(() => {
    window.accept = false;
  });
  await share.click();
  await film.getByText("Sharing is unavailable. Try Copy link.").waitFor();
  assert.equal(await page.evaluate(() => window.attempts.length), 4);
  await copy.click();
  await film.getByText("Copying…").waitFor();
  await cue.focus();
  await page.evaluate(() => window.writes[1].reject());
  await film.getByText(/Select the address/).waitFor();
  assert.ok(await cue.evaluate((el) => el === document.activeElement));
  await copy.press("Enter");
  await film.getByText("Copying…").waitFor();
  await page.evaluate(() => window.writes[2].reject());
  const selected = film.locator("#film-address:focus");
  await selected.waitFor();
  assert.equal(
    await selected.evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd)),
    `${programme}?t=85`,
  );
}

export async function sharingEvents(page) {
  const film = page.locator("film-links");
  await film.locator("jsy-sharing").evaluate((el) => {
    const viewer = window.ng.getComponent(el);
    window.changes = [];
    viewer.scopeRequested.subscribe((scope) => window.changes.push(scope));
    viewer.copyRequested.subscribe(({ resourceId, scope, title, address, complete }) => {
      window.changes.push({ resourceId, scope, title, address });
      complete("copied");
      complete("denied");
    });
  });
  await radio(film, "Programme").check();
  await preview(film, programme);
  await button(film, "Copy link").click();
  await film.getByText("Link copied.").waitFor();
  assert.deepEqual(await page.evaluate(() => window.changes), [
    "programme",
    { resourceId: "crossing", scope: "programme", title: "The last crossing", address: programme },
  ]);

  const single = page.locator("article-link");
  await single.evaluate((el) => {
    const host = window.ng.getComponent(el);
    host.links = [{ ...host.links[0], id: "other", canCopy: false }];
    window.ng.applyChanges(host);
  });
  await single.getByText("This link is unavailable.").waitFor();
  assert.equal(await single.getByRole("textbox").count(), 0);
  await single.getByRole("radio").press("Space");
  await single.locator("#tide-address:focus").waitFor();
  assert.equal(await single.getByRole("button").count(), 0);
  await single.evaluate((el) => {
    const host = window.ng.getComponent(el);
    host.links = [];
    window.ng.applyChanges(host);
  });
  await single.getByText("This link is unavailable.").waitFor();
  await single.locator('p[role="status"]:focus').waitFor();
  assert.equal(await single.getByRole("radio").count(), 0);
}

export async function touchSharing(page) {
  const film = page.locator("film-links");
  await radio(film, "At 01:24").tap();
  await preview(film, `${programme}?t=84`);
  assert.equal(await film.locator("#film-address").getAttribute("dir"), "ltr");
  const help = page.locator("help-link");
  await button(help, "Get help link").tap();
  const dialog = help.getByRole("dialog", { name: "Help link" });
  await button(dialog, "Copy link").tap();
  await dialog.locator("#help-address:focus").waitFor();
  await button(dialog, "Close").tap();
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await button(help, "Get help link").evaluate((el) => document.activeElement === el));
}
