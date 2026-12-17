import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Plain route.fulfill({ path }) makes Chromium treat the video as a non-seekable stream.
export async function serveFilm(route, path) {
  const range = route.request().headers().range;
  const bytes = await readFile(path);
  const headers = { "accept-ranges": "bytes" };
  if (!range) return route.fulfill({ path, headers });
  const parts = /^bytes=(\d+)-(\d*)$/.exec(range);
  assert.ok(parts, range);
  const start = Number(parts[1]);
  const end = Math.min(bytes.length - 1, parts[2] ? Number(parts[2]) : bytes.length - 1);
  return route.fulfill({
    status: 206,
    contentType: "video/webm",
    headers: { ...headers, "content-range": `bytes ${start}-${end}/${bytes.length}` },
    body: bytes.subarray(start, end + 1),
  });
}

const button = (root, name) => root.getByRole("button", { name, exact: true });
const at = (page, seconds, tag = "tide-studio") =>
  page.waitForFunction(
    ([tag, time]) => {
      const video = document.querySelector(`${tag} video`);
      return video?.readyState >= 2 && video.paused && !video.seeking && video.currentTime === time;
    },
    [tag, seconds],
  );

async function released(handle) {
  assert.deepEqual(
    await handle.evaluate((v) => [
      v.isConnected,
      v.paused,
      v.hasAttribute("src"),
      v.querySelector("track")?.hasAttribute("src") ?? false,
    ]),
    [false, true, false, false],
  );
  await handle.dispose();
}

export async function videoFlow(page) {
  const group = page.locator("tide-studio");
  const video = group.locator("video");
  await at(page, 0);
  assert.deepEqual(
    await video.evaluate((v) => [
      v.controls,
      v.playsInline,
      v.autoplay,
      v.duration,
      v.videoWidth,
      v.videoHeight,
    ]),
    [true, true, false, 14, 960, 540],
  );
  await page.waitForFunction(() => document.querySelector("tide-studio track").readyState === 2);
  assert.deepEqual(
    await video.evaluate((v) => Array.from(v.textTracks[0].cues, (c) => c.startTime)),
    [0, 4, 7, 10],
  );
  for (const time of ["0:04", "0:10", "0:07"]) {
    const cue = button(group, `Seek to ${time}`);
    await cue.press("Enter");
    await at(page, Number(time.slice(2)));
    await group.locator("video:focus").waitFor();
    await group.locator('button[aria-current="time"]').getByText(time, { exact: true }).waitFor();
    assert.deepEqual(
      await video.evaluate((v) => Array.from(v.textTracks[0].activeCues, (c) => c.text)),
      [await group.locator('li:has([aria-current="time"]) span').innerText()],
    );
  }
  const first = await video.elementHandle();
  await button(group, "Interrupt stream").press("Enter");
  await group.locator('[role="alert"] button:focus').waitFor();
  assert.equal(await group.locator(".jsy-video__time:disabled").count(), 4);
  await released(first);
  await button(group, "Retry video").press("Enter");
  await at(page, 7);
  await group.locator("video:focus").waitFor();
  await button(group, "Play from here").click();
  await page.waitForFunction(() => document.querySelector("tide-studio video").currentTime > 7);
  const playing = await video.elementHandle();
  await group.locator("select").selectOption("quay");
  await at(page, 0);
  await released(playing);
  assert.equal(await video.evaluate((v) => v.duration), 16);
  assert.equal(await group.locator(".jsy-video__time").count(), 5);
  await button(group, "Seek to 0:13").click();
  await at(page, 13);
  // The native seek can finish before Angular renders the confirmed position.
  await group
    .locator(".jsy-card strong")
    .filter({ hasText: /^13\.0 s$/ })
    .waitFor();

  const gate = page.locator("preview-gate");
  assert.equal(await gate.locator("video,track").count(), 0);
  assert.equal(await gate.locator(".jsy-video__time:disabled").count(), 5);
  await button(gate, "Load preview").press("Enter");
  await at(page, 4, "preview-gate");
  await gate.locator("video:focus").waitFor();
  await gate.getByText(/Captions unavailable/).waitFor();
  assert.equal(await gate.locator("track").evaluate((track) => track.readyState), 3);
  await button(gate, "Seek to 0:11").press("Enter");
  await at(page, 11, "preview-gate");
  const preview = await gate.locator("video").elementHandle();
  await gate.locator("video").press("Space");
  await page.waitForFunction(() => document.querySelector("preview-gate video").currentTime > 11);
  await button(gate, "Close preview").press("Enter");
  await gate.locator(".jsy-poster:focus").waitFor();
  await released(preview);
}

export async function playbackGroup(page) {
  const studio = page.locator("tide-studio");
  const gate = page.locator("preview-gate");
  const video = studio.locator("video");
  const preview = gate.locator("video");
  // Use two instances of the same recording with independent playheads.
  await studio.locator("select").selectOption("quay");
  await button(studio, "Seek to 0:04").press("Enter");
  await at(page, 4);
  await button(studio, "Play from here").press("Enter");
  await page.waitForFunction(() => document.querySelector("tide-studio video").currentTime > 4);
  await button(gate, "Load preview").press("Enter");
  await at(page, 4, "preview-gate");
  await button(gate, "Seek to 0:08").press("Enter");
  await at(page, 8, "preview-gate");
  assert.ok(await video.evaluate((v) => !v.paused));
  await preview.press("Space");
  await page.waitForFunction(() => document.querySelector("preview-gate video").currentTime > 8);
  await studio.getByText("Paused", { exact: true }).waitFor();
  assert.ok(await preview.evaluate((v) => v.matches(":focus") && !v.paused));
  const held = await video.evaluate((v) => v.currentTime);
  assert.ok(held > 4);
  await at(page, held);
  await button(studio, "Play from here").press("Enter");
  await page.waitForFunction(
    (time) => document.querySelector("tide-studio video").currentTime > time,
    held,
  );
  await gate.getByText("Paused", { exact: true }).waitFor();
  assert.ok(await preview.evaluate((v) => v.paused && v.currentTime > 8));
  await page.locator("basin-lesson video").press("Space");
  await page.waitForFunction(() => document.querySelector("basin-lesson video").currentTime > 0);
  assert.ok(await video.evaluate((v, time) => v.paused && v.currentTime > time, held));

  // Both starts are queued before either play event fires. The last request wins.
  await page.locator("basin-lesson video").press("Space");
  await page.evaluate(async () => {
    const first = document.querySelector("tide-studio video");
    const last = document.querySelector("basin-lesson video");
    await Promise.allSettled([first.play(), last.play()]);
  });
  assert.ok(await video.evaluate((v) => v.paused));
  assert.ok(await page.locator("basin-lesson video").evaluate((v) => !v.paused));
}

export async function touchVideo(page) {
  const group = page.locator("tide-studio");
  await button(group, "Seek to 0:07").tap();
  await at(page, 7);
  await button(group, "Interrupt stream").tap();
  await button(group, "Retry video").tap();
  await at(page, 7);
  const gate = page.locator("preview-gate");
  await button(gate, "Load preview").tap();
  await at(page, 4, "preview-gate");
  await button(gate, "Close preview").tap();
  await gate.locator(".jsy-poster").waitFor();
}

export async function videoEvents(page, expectOwner) {
  const group = page.locator("tide-studio");
  const player = group.locator("jsy-player");
  const video = player.locator("video");
  await at(page, 0);
  await player.evaluate((el) => {
    const cmp = window.ng.getComponent(el);
    window.playerEvents = [];
    for (const name of [
      "playRequested",
      "retryRequested",
      "seekRequested",
      "timeObserved",
      "playbackFailed",
    ])
      cmp[name].subscribe((value) => window.playerEvents.push([name, value]));
  });
  const events = (name) =>
    page.evaluate(
      (key) => window.playerEvents.filter(([n]) => n === key).map(([, value]) => value),
      name,
    );
  await button(group, "Seek to 0:07").click();
  await at(page, 7);
  await group.getByText("7.0 s", { exact: true }).waitFor();
  await button(group, "Interrupt stream").click();
  const retry = button(group, "Retry video");
  await expectOwner(retry, "JsyButton");
  assert.deepEqual((await events("playbackFailed")).at(-1), {
    id: "pier",
    revision: "1",
    stage: "playback",
    seconds: 7,
  });
  await group.evaluate((el) => {
    const studio = window.ng.getComponent(el).studio;
    studio.choose("quay");
    studio.interrupted.set(true);
  });
  await group.getByText(/first frame did not load/).waitFor();
  assert.deepEqual((await events("playbackFailed")).at(-1), {
    id: "quay",
    revision: "1",
    stage: "load",
    seconds: null,
  });
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/films/south-quay.webm",
    async (route) => {
      await held;
      await route.fallback();
    },
    { times: 1 },
  );
  try {
    const request = page.waitForRequest("**/films/south-quay.webm");
    await retry.click();
    await request;
    assert.equal(await video.evaluate((v) => v.readyState), 0);
    await button(group, "Seek to 0:04").click();
    await button(group, "Seek to 0:13").click();
    assert.equal((await events("timeObserved")).filter((e) => e.id === "quay").length, 0);
  } finally {
    release();
  }
  await at(page, 13);
  await group.getByText("13.0 s", { exact: true }).waitFor();
  assert.deepEqual(await events("seekRequested"), [7, 4, 13]);
  assert.deepEqual(await events("retryRequested"), ["quay"]);
  assert.deepEqual(
    (await events("timeObserved")).filter((e) => e.id === "quay"),
    [{ id: "quay", revision: "1", seconds: 13 }],
  );

  await video.evaluate((v) => {
    v.play = () => {
      delete v.play;
      return Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
    };
  });
  await button(group, "Play from here").click();
  await expectOwner(button(player, "Play"), "JsyButton");
  await player.locator("button:focus").waitFor();
  assert.equal((await events("playbackFailed")).at(-1).stage, "start");
  await button(player, "Play").press("Enter");
  await player.getByText("Playing", { exact: true }).waitFor();
  assert.deepEqual(await events("playRequested"), ["quay"]);
  await video.evaluate((v) => v.pause());
  await player.getByText("Paused", { exact: true }).waitFor();

  // Neither a late browser rejection nor events from the discarded element can change the new film.
  const old = await video.elementHandle();
  await video.evaluate((v) => {
    v.play = () =>
      new Promise((_, reject) => {
        window.rejectOld = reject;
      });
  });
  await button(group, "Play from here").click();
  await group.locator("select").selectOption("pier");
  await at(page, 0);
  await old.evaluate((v) => {
    window.rejectOld(new DOMException("Late", "NotAllowedError"));
    for (const name of ["loadedmetadata", "timeupdate", "error"]) v.dispatchEvent(new Event(name));
  });
  await released(old);
  assert.equal((await events("playbackFailed")).length, 3);
  assert.deepEqual((await events("timeObserved")).at(-1), {
    id: "pier",
    revision: "1",
    seconds: 0,
  });
  await player.getByText("Ready", { exact: true }).waitFor();

  // An edit can replace the content without changing the address or the recording ID.
  await button(group, "Seek to 0:07").click();
  await at(page, 7);
  const original = await video.elementHandle();
  await group.evaluate((el) => {
    window.ng.getComponent(el).studio.selection.update((film) => ({ ...film, revision: "2" }));
  });
  await at(page, 0);
  await released(original);
  await group.getByText("0.0 s", { exact: true }).waitFor();
  assert.deepEqual((await events("timeObserved")).at(-1), {
    id: "pier",
    revision: "2",
    seconds: 0,
  });
}
