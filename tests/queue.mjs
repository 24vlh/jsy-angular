import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const entry = ".jsy-playlist__entry";
const marker = 'a[aria-current="time"]';
const selected = 'a[aria-current="true"]';

async function paused(page, time, duration = 14) {
  await page.waitForFunction(
    ([time, duration]) => {
      const v = document.querySelector("tidal-cinema video");
      return (
        v?.paused &&
        v.duration === duration &&
        !v.seeking &&
        v.currentTime === time &&
        v.readyState >= 2
      );
    },
    [time, duration],
  );
}

function theatre(page) {
  const group = page.locator("tidal-cinema");
  const dialog = group.locator("dialog");
  const queue = dialog.locator("jsy-programme-queue");
  return {
    group,
    dialog,
    queue,
    video: dialog.locator("video"),
    poster: group.locator(".jsy-poster"),
    link: group.locator("a.jsy-link").first(),
  };
}

export async function theatrePlayback(page) {
  const { poster, dialog, video, link } = theatre(page);
  const inline = page.locator("study-pair video");
  let held = 0;
  for (const opener of [poster, link]) {
    await inline.press("Space");
    await page.waitForFunction(
      (time) => document.querySelector("study-pair video").currentTime > time + 0.1,
      held,
    );
    await opener.press("Enter");
    await paused(page, 7);
    assert.ok(await inline.evaluate((v) => v.paused));
    const time = await inline.evaluate((v) => v.currentTime);
    assert.ok(time > held);
    held = time;
    await video.press("Space");
    await page.waitForFunction(() => document.querySelector("tidal-cinema video").currentTime > 7);
    const film = await video.elementHandle();
    if (opener === poster) await page.keyboard.press("Escape");
    else await button(dialog, "Close").press("Enter");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await opener.evaluate((el) => el.matches(":focus")));
    assert.ok(await film.evaluate((v) => !v.isConnected && v.paused && !v.hasAttribute("src")));
    await film.dispose();
    assert.ok(await inline.evaluate((v, time) => v.paused && v.currentTime === time, held));
  }
}

export async function queueFlow(page) {
  const { group, dialog, queue, video, poster, link } = theatre(page);
  const root = page.url().split("#")[0];
  assert.equal(await video.count(), 0);
  assert.equal(await poster.getAttribute("href"), await link.getAttribute("href"));
  await poster.press("Enter");
  await paused(page, 7);
  await dialog.locator("header button:focus").waitFor();
  assert.equal(await queue.locator(marker).getAttribute("href"), "#tide-pier-7");
  await button(queue, "Find current").press("Enter");
  await queue.locator(`${marker}:focus`).waitFor();
  await paused(page, 7);
  await queue.getByText("Incoming tide", { exact: false }).click();
  await paused(page, 0);

  // Extension, failure and retry all happen during playback of the same element.
  const original = await video.elementHandle();
  await video.evaluate((v) => {
    v.playbackRate = 0.5;
  });
  await video.press("Space");
  await page.waitForFunction(() => document.querySelector("tidal-cinema video").currentTime > 0);
  const advancing = async () =>
    original.evaluate((v) => {
      if (!v.isConnected || v.paused) throw new Error("Paging interrupted playback");
      return v.currentTime;
    });
  let last = await advancing();
  await button(queue, "Load earlier film").press("Enter");
  await queue.locator(entry).nth(1).waitFor();
  assert.ok((await advancing()) > last);
  last = await advancing();
  assert.equal(await queue.locator(selected).getAttribute("href"), "#tide-pier-0");
  await queue.getByText(/2 of 2/).waitFor();
  await button(queue, "Load later film").click();
  await button(queue, "Retry later film").waitFor();
  assert.ok((await advancing()) > last);
  last = await advancing();
  assert.equal(await queue.locator(entry).count(), 2);
  await button(queue, "Retry later film").click();
  await queue.locator(entry).nth(2).waitFor();
  assert.ok((await advancing()) > last);
  assert.deepEqual(
    await queue.locator(entry).evaluateAll((anchors) => anchors.map((a) => a.hash)),
    ["#tide-north-0", "#tide-pier-0", "#tide-quay-0"],
  );
  await queue.locator(entry).last().press("Enter");
  await paused(page, 0, 16);
  assert.ok(await original.evaluate((v) => !v.isConnected && v.paused && !v.hasAttribute("src")));
  await original.dispose();
  assert.equal(await queue.getByText(/Midday crest/).count(), 0);
  await queue.getByText(/Evening crest/).click();
  await paused(page, 13, 16);
  await queue.locator('a[aria-current="time"][href="#tide-quay-13"]').waitFor();
  await button(dialog, "Seek to 0:04").click();
  await paused(page, 4, 16);
  await button(queue, "Find current").click();
  await queue.locator('a:focus[href="#tide-quay-4"]').waitFor();
  await queue.getByText(/Evening crest/).click();
  await paused(page, 13, 16);
  await page.keyboard.press("Escape");
  await group.locator(".jsy-poster:focus").waitFor();
  assert.equal(await video.count(), 0);

  // The same address occurs on two different openers.
  for (const opener of [link, poster, link]) {
    await opener.click();
    await paused(page, 7);
    await button(dialog, "Close").click();
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await opener.evaluate((el) => el.matches(":focus")));
  }
  const notes = page.locator("chapter-notes");
  await notes.locator('jsy-programme-queue a[href$="t=13"]').press("Enter");
  await notes.getByRole("heading", { name: "Compare the high note" }).waitFor();
  assert.equal(await notes.locator("article a").getAttribute("href"), "films/south-quay.webm#t=13");
  assert.equal(await notes.locator("video").count(), 0);

  await page.goto(`${root}#tide-quay-13`);
  await page.reload();
  await paused(page, 13, 16);
  await queue.locator('a[aria-current="time"][href="#tide-quay-13"]').waitFor();
  await video.press("Space");
  await page.waitForFunction(() => document.querySelector("tidal-cinema video").currentTime > 13);
  await page.evaluate(() => {
    location.hash = "tide-quay-4";
  });
  await paused(page, 4, 16);
  await dialog.locator("header button:focus").waitFor();
  await page.keyboard.press("Escape");
  await group.locator(".jsy-poster:focus").waitFor();
}

export async function queueEvents(page, expectComponent, expectOwner) {
  const { group, dialog, queue, poster } = theatre(page);
  await poster.click();
  await paused(page, 7);
  await expectComponent(queue, "JsyProgrammeQueue");
  await expectComponent(dialog.locator("jsy-player"), "JsyPlayer");
  for (const control of await dialog.locator("button[jsyButton]").all())
    await expectOwner(control, "JsyButton");
  await group.evaluate((el) => {
    const queue = window.ng.getComponent(el.querySelector("jsy-programme-queue"));
    window.queueRequests = [];
    window.selections = [];
    queue.selectionRequested.subscribe((value) => window.selections.push(value));
    // Retain requests to simulate delayed or duplicated responses.
    window.ng.getComponent(el).studio.extend = (request) => window.queueRequests.push(request);
  });
  const target = queue.locator('a[href="#tide-pier-10"]');
  assert.equal(
    await target.evaluate((el) =>
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true })),
    ),
    true,
  );
  assert.deepEqual(await page.evaluate(() => window.selections), []);
  await target.press("Enter");
  await paused(page, 10);
  assert.deepEqual(await page.evaluate(() => window.selections), [
    { id: "pier", seconds: 10, href: "#tide-pier-10" },
  ]);

  const earlier = button(queue, "Load earlier film");
  const later = button(queue, "Load later film");
  await earlier.press("Enter");
  await earlier.press("Enter");
  await later.press("Enter");
  assert.deepEqual(
    await page.evaluate(() => window.queueRequests.map((r) => [r.edge, r.cursor, r.programmeId])),
    [["before", "north", "tides"]],
  );
  await expectOwner(button(queue, "Cancel loading"), "JsyButton");
  await button(queue, "Cancel loading").press("Enter");
  assert.ok(await earlier.evaluate((el) => el.matches(":focus")));
  await paused(page, 10);
  await earlier.press("Enter");
  assert.deepEqual(
    await page.evaluate(() => {
      const [cancelled, active] = window.queueRequests;
      return [
        cancelled.signal.aborted,
        cancelled.finish("loaded"),
        active.finish("failed"),
        active.finish("loaded"),
      ];
    }),
    [true, false, true, false],
  );
  await button(queue, "Retry earlier film").click();
  await group.evaluate((el) => window.ng.getComponent(el).studio.open("#tide-pier-7"));
  await button(queue, "Load earlier film").waitFor();
  assert.ok(await page.evaluate(() => window.queueRequests[2].signal.aborted));
  await later.click();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(
    await page.evaluate(() =>
      window.queueRequests.slice(2).map((r) => [r.signal.aborted, r.finish("loaded")]),
    ),
    [
      [true, false],
      [true, false],
    ],
  );
  await poster.click();
  await paused(page, 7);
  assert.equal(await queue.locator(entry).count(), 1);
  await page.keyboard.press("Escape");
}

export async function touchQueue(page) {
  const { dialog, queue, poster } = theatre(page);
  await poster.tap();
  await paused(page, 7);
  const position = queue.locator(".jsy-playlist__position bdi").first();
  assert.equal(await position.innerText(), "1 of 1");
  assert.equal(await position.evaluate((el) => getComputedStyle(el).direction), "ltr");
  await queue.getByText(/Ebb tide/).tap();
  await paused(page, 10);
  await button(queue, "Find current").tap();
  await queue.locator(`${marker}:focus`).waitFor();
  assert.ok(
    await dialog.evaluate(
      (el) =>
        el.scrollHeight <= el.clientHeight + 1 &&
        el.scrollWidth <= el.clientWidth + 1 &&
        el.querySelector(".jsy-dialog__body").scrollWidth <=
          el.querySelector(".jsy-dialog__body").clientWidth + 1,
    ),
  );
  await button(dialog, "Close").tap();
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await poster.evaluate((el) => el.matches(":focus")));
}
