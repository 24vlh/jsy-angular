import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const lines = (root) => root.locator(".jsy-log__entry");
const atEnd = (box) =>
  box.evaluate((el) => Math.abs(el.scrollHeight - el.scrollTop - el.clientHeight) < 2);
const review = (root) => root.getByRole("button", { name: /^Review selected/ });
const text = (root) => root.locator("dialog textarea");

export async function checkLog(page, root) {
  const viewport = root.getByRole("region", { name: "Transfer messages" });
  const batch = button(root, "Add batch");
  const rows = lines(root);
  await rows.last().waitFor();
  assert.equal(await rows.count(), 9);
  assert.ok(await atEnd(viewport));
  await batch.click();
  await root.getByText("#12 · Verified captions").waitFor();
  assert.ok(await atEnd(viewport));
  assert.deepEqual(
    await rows.locator("time").allTextContents(),
    ["00", "03", "06", "09"].flatMap((n) => Array(3).fill(`10:00:${n}`)),
  );

  await viewport.press("Home");
  await root.getByText("View paused · 0 new").waitFor();
  await page.waitForFunction(
    () => document.querySelector("transfer-monitor .jsy-log").scrollTop === 0,
  );
  const position = await viewport.evaluate((el) => el.scrollTop);
  const held = await rows.allTextContents();
  await batch.click();
  await root.getByText("View paused · 3 new").waitFor();
  await root.getByText(/Older lines expired from this feed · 3\./).waitFor();
  assert.deepEqual(await rows.allTextContents(), held);
  assert.equal(await viewport.evaluate((el) => el.scrollTop), position);
  await button(root, "Resume view").click();
  await root.getByText("#15 · Verified cover image").waitFor();
  assert.equal(await rows.count(), 12);
  assert.ok(await atEnd(viewport));

  // An ordinary text selection also protects the current lines.
  await rows
    .last()
    .locator("span")
    .evaluate((el) => window.getSelection().selectAllChildren(el));
  await root.getByText("View paused · 0 new").waitFor();
  await batch.evaluate((el) => el.click());
  await root.getByText("View paused · 3 new").waitFor();
  assert.equal(
    await page.evaluate(() => window.getSelection().toString()),
    "#15 · Verified cover image",
  );
  await button(root, "Resume view").click();
  await root.getByText("#18 · Verified captions").waitFor();

  // Check in reverse order. A filter may hide checked items without silently dropping them.
  await root.getByRole("checkbox", { name: /#18 / }).check();
  await root.getByRole("checkbox", { name: /#17 / }).check();
  await root.getByLabel("Source", { exact: true }).selectOption("Copy");
  const hidden = button(root, "Review selected (2) · 1 hidden");
  await hidden.waitFor();
  const search = root.getByRole("searchbox");
  await search.fill("missing");
  await root.getByText(/No matching lines/).waitFor();
  await button(root, "Review selected (2) · 2 hidden").waitFor();
  await search.fill("CAPTIONS");
  await hidden.waitFor();
  assert.equal(await rows.count(), 2);
  await hidden.click();
  const expected = "10:00:15  Copy  #17 · Copied captions\n10:00:15  Test  #18 · Verified captions";
  await text(root).waitFor();
  assert.equal(await text(root).inputValue(), expected);
  await button(root, "Copy lines").click();
  await root.getByText("Copied the reviewed lines.").waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected);
  await page.keyboard.press("Escape");
  await text(root).waitFor({ state: "hidden" });
  assert.ok(await hidden.evaluate((el) => el.matches(":focus")));

  await page.evaluate(() =>
    Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: () => Promise.reject(new Error("denied")),
    }),
  );
  await hidden.click();
  await button(root, "Copy lines").click();
  await root.getByText(/Copy the selected text manually/).waitFor();
  assert.ok(
    await text(root).evaluate(
      (el) =>
        el.matches(":focus") && el.selectionStart === 0 && el.selectionEnd === el.value.length,
    ),
  );
  await button(root, "Back to log").click();
  await page.evaluate(() => {
    delete navigator.clipboard.writeText;
  });
  await button(root, "Clear filters").click();
  await button(root, "Review selected (2)").waitFor();
  await button(root, "Resume and clear selection").click();
  await root.getByText("Following latest").waitFor();
  assert.equal(await root.getByRole("checkbox", { checked: true }).count(), 0);
  assert.ok(await atEnd(viewport));

  await button(root, "Start feed").click();
  await button(root, "Disconnect").waitFor();
  await button(root, "Pause view").click();
  await root.getByText("View paused · 0 new").waitFor();
  await root.getByRole("checkbox").last().check();
  await button(root, "Review selected (1)").click();
  await text(root).waitFor();
  const frozen = await text(root).inputValue();
  for (let i = 0; i < 5; i++) await page.clock.fastForward(3050);
  await root.getByText("View paused · 15 new").waitFor();
  await root
    .getByRole("alert")
    .filter({ hasText: /Review expired/ })
    .waitFor();
  assert.equal(await text(root).inputValue(), frozen);
  assert.ok(await button(root, "Copy lines").isDisabled());
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected);
  await button(root, "Back to log").click();
  await button(root, "Disconnect").click();
  await button(root, "Start feed").waitFor();
  await page.clock.fastForward(3300);
  await root.getByText("View paused · 15 new").waitFor();
  assert.equal(await root.getByRole("checkbox", { checked: true }).count(), 1);
  await button(root, "Resume and clear selection").click();
  await root.getByText("#33 · Verified cover image").waitFor();
  await root.getByRole("checkbox").last().check();
  await button(root, "Review selected (1)").click();
  await button(root, "Copy lines").click();
  await root.getByText("Copied the reviewed lines.").waitFor();
  const fresh = await text(root).inputValue();
  assert.match(fresh, /#33 · Verified cover image/);
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), fresh);
  await button(root, "Back to log").click();
  await search.fill("cover");
  await root.getByLabel("Machine", { exact: true }).selectOption("Mobile");
  await root.getByText("Following latest").waitFor();
  await root.getByText("#1 · Opened manifest").waitFor();
  assert.equal(await rows.count(), 9);
  assert.equal(await search.inputValue(), "");
  assert.ok(await review(root).isDisabled());
  assert.equal(await root.getByText(/Older lines expired/).count(), 0);
}

export async function logEvents(page, root) {
  await root.locator("jsy-live-log").evaluate((node) => {
    const log = window.ng.getComponent(node);
    window.reviews = [];
    log.reviewRequested.subscribe((event) =>
      window.reviews.push([event.streamId, event.entries.map((e) => e.sequence)]),
    );
  });
  const last = root.getByRole("checkbox").last();
  await last.press("Space");
  await button(root, "Add batch").click();
  await root.getByText("View paused · 3 new").waitFor();
  await button(root, "Review selected (1)").click();
  await text(root).waitFor();
  assert.deepEqual(await page.evaluate(() => window.reviews), [["Studio-1", [9]]]);
  await page.keyboard.press("Escape");
  await button(root, "Clear selection").click();
  await button(root, "Resume view").waitFor();
  assert.ok(await review(root).isDisabled());

  await button(root, "Start feed").click();
  await button(root, "Disconnect").waitFor();
  const connected = await root.evaluateHandle(
    (node) => window.ng.getComponent(node).feed.connected,
  );
  assert.equal(await connected.evaluate((read) => read()), true);
  await page.locator("#navigation").getByRole("link", { name: "Buttons", exact: true }).click();
  await page.locator("print-copies").waitFor();
  assert.equal(await connected.evaluate((read) => read()), false);
  await connected.dispose();
}

export async function touchLog(root) {
  await root.getByRole("checkbox").last().tap();
  await button(root, "Review selected (1)").tap();
  await text(root).waitFor();
  assert.match(await text(root).inputValue(), /#9 · Verified cover image/);
  await button(root, "Back to log").tap();
  await button(root, "Resume and clear selection").tap();
  await root.getByText("Following latest").waitFor();
}
