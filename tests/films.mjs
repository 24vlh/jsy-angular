import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserName } from "./runner.mjs";

/** Starts or stops a film. In Safari Space belongs to the buttons in the film and not to the film. */
export const toggle = (video) => (browserName === "webkit" ? video.click() : video.press("Space"));

/**
 * Safari asks the settings of the computer whether captions show and not the page. Here they are off,
 * so the reader switches them on in the film.
 */
export const captionsOn = (video) =>
  video.evaluate((film, off) => {
    if (off) film.textTracks[0].mode = "showing";
  }, browserName === "webkit");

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

/** The film in this place has stopped at exactly this second. */
export const stoppedAt = (place, seconds) =>
  place
    .locator("video")
    .evaluate(
      (video, time) =>
        video.paused && !video.seeking && video.readyState >= 2 && video.currentTime === time,
      seconds,
    );

/** The film in this place plays and is past this second. */
export const playsAfter = (place, seconds) =>
  place
    .locator("video")
    .evaluate((video, time) => !video.paused && video.currentTime > time, seconds);

/**
 * Stands in for the player of YouTube and speaks its messages. It keeps every address that was
 * asked for. "silent" is a player that never answers, "gone" one whose film was removed.
 */
export async function youtube(page, kind = "good") {
  const site = { kind, asked: [] };
  await page.route("https://www.youtube-nocookie.com/**", (route) => {
    site.asked.push(new URL(route.request().url()));
    return route.fulfill({
      contentType: "text/html",
      body: site.kind === "silent" ? "<title>Silent</title>" : player(site.kind),
    });
  });
  return site;
}

const player = (kind) => `<!doctype html><title>Player</title>
<button id="time">0</button>
<script>
  const start = new URLSearchParams(location.search);
  let seconds = Number(start.get("start") ?? 0);
  let state = start.has("autoplay") ? 1 : 5;
  const tell = (event, info) => {
    document.querySelector("#time").textContent = seconds + " " + state;
    parent.postMessage(JSON.stringify({ event, info }), "*");
  };
  const change = (next) => {
    state = next;
    tell("onStateChange", state);
    tell("infoDelivery", { playerState: state, currentTime: seconds });
  };
  let known = false;
  addEventListener("message", ({ data }) => {
    const { event, func, args } = JSON.parse(data);
    if (event === "listening" && !known) {
      known = true;
      if (${JSON.stringify(kind)} === "gone") tell("onError", 100);
      else {
        tell("onReady");
        change(state);
      }
    }
    if (func === "seekTo") {
      seconds = args[0];
      tell("infoDelivery", { currentTime: seconds });
    }
    if (func === "playVideo") change(1);
    if (func === "pauseVideo") change(2);
  });
</script>`;
