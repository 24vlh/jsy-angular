import assert from "node:assert/strict";
import test from "node:test";
import {
  playerAddress,
  youtubeFilms,
  youtubeId,
} from "../projects/jsy-angular/src/media/embed-state.ts";

const id = "aqz-KE-bpKQ";
const start = { play: true, seconds: 0, origin: "https://example.org", locale: "en" };

test("every usual link to a film gives its ID, and nothing else does", () => {
  for (const href of [
    `https://www.youtube.com/watch?v=${id}&list=PL1`,
    `https://m.youtube.com/watch?app=desktop&v=${id}`,
    `https://youtu.be/${id}?t=40`,
    `https://www.youtube.com/embed/${id}`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube-nocookie.com/embed/${id}`,
  ])
    assert.equal(youtubeId(href), id, href);
  for (const href of [
    "",
    "/films/pier",
    "https://www.youtube.com/@harbour",
    "https://www.youtube.com/watch?v=short",
    `https://www.youtube.com/watch?v=${id}<script>`,
    `https://youtube.com.example.org/watch?v=${id}`,
    `https://example.org/watch?v=${id}`,
  ])
    assert.equal(youtubeId(href), null, href);
});

test("the player starts by itself only after a press", () => {
  const address = (change) =>
    new URL(youtubeFilms.player(`https://youtu.be/${id}`, { ...start, ...change }));
  const pressed = address({ seconds: 42.7 });
  assert.equal(pressed.origin, "https://www.youtube-nocookie.com");
  assert.equal(pressed.pathname, `/embed/${id}`);
  assert.deepEqual(
    ["autoplay", "start", "enablejsapi", "origin"].map((name) => pressed.searchParams.get(name)),
    ["1", "42", "1", "https://example.org"],
  );
  const consent = address({ play: false });
  assert.equal(consent.searchParams.get("autoplay"), null);
  assert.equal(consent.searchParams.get("start"), null);
  assert.equal(youtubeFilms.player("https://example.org/film", start), null);
});

test("the messages of the player become time and state", () => {
  const read = (event, info) => youtubeFilms.read(JSON.stringify({ event, info, id: 1 }));
  assert.deepEqual(read("onReady", null), { state: "ready" });
  assert.deepEqual(read("onStateChange", 1), { state: "playing" });
  assert.deepEqual(read("infoDelivery", { currentTime: 3.5, playerState: 2 }), {
    state: "paused",
    seconds: 3.5,
  });
  assert.deepEqual(read("infoDelivery", { volume: 40 }), { state: undefined, seconds: undefined });
  assert.deepEqual(
    [2, 100, 101, 150, 153, 5].map((code) => read("onError", code).state),
    ["missing", "missing", "failed", "failed", "failed", "failed"],
  );
  for (const noise of ["", "hello", "null", "7", { event: "onReady" }, null, undefined])
    assert.equal(youtubeFilms.read(noise), null);
  assert.equal(read("somethingNew", {}), null);
  assert.deepEqual(JSON.parse(youtubeFilms.command("seek", 12)).args, [12, true]);
  assert.equal(JSON.parse(youtubeFilms.command("pause", 0)).func, "pauseVideo");
});

test("a player comes from a secure address or from this site", () => {
  const page = "http://192.0.2.1/films/pier";
  assert.equal(playerAddress("https://films.example/1", page).origin, "https://films.example");
  assert.equal(playerAddress("/player/1", page).href, "http://192.0.2.1/player/1");
  for (const address of [
    null,
    "",
    "http://films.example/1",
    "javascript:alert(1)",
    "data:text/html,x",
  ])
    assert.equal(playerAddress(address, page), null);
});
