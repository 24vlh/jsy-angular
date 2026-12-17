import assert from "node:assert/strict";
import test from "node:test";
import { shareIndex, shareSnapshot } from "../projects/jsy-angular/src/content/share-state.ts";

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

test("share scope IDs stay distinct even when titles or addresses match", () => {
  const index = shareIndex([film, cue, { ...film, id: "notes" }]);
  assert.equal(index.get("cue"), cue);
  assert.equal(index.get("notes").address, film.address);
  assert.equal(shareSnapshot("episode", index.get("removed")), null);
  for (const id of ["film", "", "two words"])
    assert.throws(() => shareIndex([film, { ...cue, id }]), /unique sharing scope/);
});

test("sharing preserves the exact reviewed address, title and start at zero", () => {
  const copy = { ...cue };
  const shown = shareSnapshot("episode", copy);
  copy.address = film.address;
  assert.equal(Object.isFrozen(shown), true);
  assert.deepEqual(shown, {
    resourceId: "episode",
    scope: "cue",
    title: cue.title,
    address: "https://example.org/film?t=0",
  });
  const address = `${film.address}?title=Sea%20%26%20Sky#view`;
  assert.equal(shareSnapshot("a", { ...film, address }).address, address);
});

test("no preview for an empty resource or an address the field cannot display unchanged", () => {
  assert.equal(shareSnapshot("", film), null);
  for (const address of ["", "  ", "one\rtwo", "one\ntwo"])
    assert.equal(shareSnapshot("a", { ...film, address }), null);
});
