import assert from "node:assert/strict";
import test from "node:test";
import {
  sameShared,
  shareable,
  shareDestinations,
} from "../projects/jsy-angular/src/content/share-state.ts";

const film = {
  id: "film",
  label: "Film",
  title: "A crossing",
  address: "https://example.org/film",
};
const cue = {
  id: "cue",
  label: "At 00:00",
  title: "A crossing · Start",
  address: `${film.address}?t=0`,
};

test("one address needs no list, and a list wins over the address", (t) => {
  t.mock.method(console, "error", () => {});
  assert.deepEqual(shareDestinations([], film.address, film.title), [
    { id: "page", label: film.title, title: film.title, address: film.address },
  ]);
  assert.deepEqual(shareDestinations([], "", ""), []);
  assert.deepEqual(shareDestinations([film, cue, film, { ...cue, id: "" }], "https://x.test", ""), [
    film,
    cue,
  ]);
});

test("sharing keeps the exact address, the title and a start at zero", () => {
  assert.deepEqual(shareable(cue), {
    scope: "cue",
    title: cue.title,
    address: `${film.address}?t=0`,
  });
  const address = `${film.address}?title=Sea%20%26%20Sky#view`;
  assert.equal(shareable({ ...film, address }).address, address);
  assert.equal(sameShared(shareable(cue), shareable({ ...cue, label: "Start" })), true);
  assert.equal(sameShared(shareable(cue), shareable(film)), false);
});

test("nothing to share without an address that the field can show unchanged", () => {
  assert.equal(shareable(undefined), null);
  for (const address of [undefined, "", "  ", "one\rtwo", "one\ntwo"])
    assert.equal(shareable({ ...film, address }), null);
});
