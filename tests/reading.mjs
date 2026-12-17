import assert from "node:assert/strict";

const story = (page) => page.locator("light-journal");
const resume = (root) => root.getByRole("link", { name: /^Resume/ });
const markers = (root) => root.locator(".jsy-document__markers");

// Wait for the router to finish positioning the destination, not just for the URL.
async function landed(page, id, focus = true) {
  await page.waitForFunction(
    ({ id, focus }) => {
      const target = document.getElementById(id);
      if (!target || location.hash !== `#${id}` || (focus && target !== document.activeElement))
        return false;
      const rect = target.getBoundingClientRect();
      const header = document.querySelector(".masthead")?.getBoundingClientRect().bottom ?? 0;
      return rect.top >= header - 1 && rect.top < header + 50;
    },
    { id, focus },
  );
}

export async function readingFlow(page, openTopic) {
  const root = story(page);
  const links = root.locator("nav a");
  const read = root.getByRole("checkbox");
  const progress = root.getByRole("progressbar");
  const place = markers(root).getByRole("button").nth(1);
  const current = async (id) =>
    root.locator(`a[aria-current="location"][href$="#${id}"]`).waitFor();
  await links.first().press("Enter");
  await landed(page, "first-beam");
  await links.nth(1).click();
  await landed(page, "missing-minute");
  await current("missing-minute");
  await links.last().click();
  await landed(page, "second-window");
  await current("second-window");
  await page.goBack();
  await landed(page, "missing-minute", false);
  await current("missing-minute");
  await page.goForward();
  await landed(page, "second-window", false);
  await current("second-window");
  assert.equal(await progress.getAttribute("value"), "0");
  assert.equal(await resume(root).count(), 0);

  await page.locator("#first-beam").evaluate((el) => el.scrollIntoView());
  await current("first-beam");
  await read.first().check();
  await root.locator('progress[value="1"]').waitFor();
  await root.getByText("1 read", { exact: true }).waitFor();
  await links.first().getByText("Read", { exact: true }).waitFor();
  await place.click();
  await resume(root).waitFor();
  assert.equal(await place.getAttribute("aria-pressed"), "true");
  await links.last().click();
  await landed(page, "second-window");
  await page.keyboard.press("Tab");
  await page.locator("#arrow:focus").waitFor();
  await page.keyboard.press("Enter");
  await landed(page, "ledger");
  const back = root.getByRole("link", { name: "Return to the passage" });
  assert.match(await back.getAttribute("href"), /#arrow$/);
  await back.press("Enter");
  await landed(page, "arrow");
  await page.keyboard.press("Tab");
  await root.locator("input:focus").waitFor();
  assert.ok(await read.last().evaluate((el) => el === document.activeElement));
  await page.locator("#circles").click();
  await landed(page, "ledger");
  await back.click();
  await landed(page, "circles");
  assert.equal(await progress.getAttribute("value"), "1");

  await openTopic(page, "Buttons");
  await root.waitFor({ state: "detached" });
  await openTopic(page, "Reading progress");
  await root.locator('progress[value="1"]').waitFor();
  await resume(root).click();
  await landed(page, "missing-minute");
  await current("missing-minute");
  await root.getByRole("button", { name: "Clear read marks" }).click();
  await root.locator('progress[value="0"]').waitFor();
  await resume(root).click();
  await landed(page, "missing-minute");
  await place.click();
  await resume(root).waitFor({ state: "detached" });
  await place.click();
  await resume(root).waitFor();
  await page.reload();
  await landed(page, "missing-minute");
  assert.equal(await resume(root).count(), 0);
  assert.match(await back.getAttribute("href"), /#first-beam$/);
}

export async function touchReading(page) {
  const root = story(page);
  await markers(root).last().getByRole("button").tap();
  await markers(root).last().getByRole("link").tap();
  await landed(page, "night-watch-v1-contents");
  await resume(root).tap();
  await landed(page, "second-window");
  await root.locator('a[aria-current="location"][href$="#second-window"]').waitFor();
  await page.locator("#arrow").tap();
  await landed(page, "ledger");
  await page.locator("#ledger a").tap();
  await landed(page, "arrow");
}

export async function readingEvents(page) {
  const root = story(page);
  await root.locator("article").evaluate((el) => {
    const reader = window.ng.getComponent(el);
    window.readingEvents = [];
    for (const key of ["readRequested", "placeRequested", "activeChanged"])
      reader[key].subscribe((value) => window.readingEvents.push({ key, value }));
  });
  const first = root.getByRole("checkbox").first();
  await first.check();
  await root.locator('progress[value="1"]').waitFor();
  await markers(root).last().getByRole("button").click();
  await resume(root).click();
  await landed(page, "second-window");
  await page.waitForFunction(() =>
    window.readingEvents.some(
      (e) => e.key === "activeChanged" && e.value.sectionId === "second-window",
    ),
  );
  const events = await page.evaluate(() =>
    window.readingEvents.filter((e) => e.key !== "activeChanged"),
  );
  assert.deepEqual(events, [
    {
      key: "readRequested",
      value: { documentId: "night-watch-v1", sectionId: "first-beam", read: true },
    },
    { key: "placeRequested", value: { documentId: "night-watch-v1", sectionId: "second-window" } },
  ]);
  // Two native changes before change detection must cancel each other.
  const second = root.getByRole("checkbox").nth(1);
  await second.evaluate((input) => {
    input.click();
    input.click();
  });
  assert.deepEqual(
    await page.evaluate(() =>
      window.readingEvents.filter((e) => e.key === "readRequested").map((e) => e.value.read),
    ),
    [true, true, false],
  );
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
      ),
  );
  assert.equal(await second.isChecked(), false);
  assert.equal(await first.isChecked(), true);
  // Declining a request leaves the input array unchanged.
  await root.evaluate((el) => {
    window.ng.getComponent(el).journal.mark = () => {};
  });
  await second.click();
  await root.locator("input:not(:checked)").nth(1).waitFor();
  assert.equal(await second.isChecked(), false);
  assert.equal(await root.locator("progress").getAttribute("value"), "1");
  const result = await page.locator("#arrow").evaluate((link) => {
    const reader = window.ng.getComponent(link.closest("article"));
    let prevented;
    link.addEventListener(
      "click",
      (event) => {
        prevented = event.defaultPrevented;
        event.preventDefault();
      },
      { once: true },
    );
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
    return [prevented, reader.returnHref("ledger", "first-beam")];
  });
  assert.equal(result[0], false);
  assert.match(result[1], /#first-beam$/);
}
