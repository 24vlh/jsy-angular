import assert from "node:assert/strict";
import test from "node:test";
import { dataState } from "../projects/jsy-angular/src/data-state-rules.ts";
import { initials, toneOf } from "../projects/jsy-angular/src/person-state.ts";

const facts = { loading: false, failed: false, known: false, empty: true, online: true };
const state = (change) => dataState({ ...facts, ...change });

test("content that is here stays readable", () => {
  const known = { known: true, empty: false };
  assert.equal(state({ ...known }), "ready");
  assert.equal(state({ ...known, loading: true }), "refreshing");
  assert.equal(state({ ...known, failed: true }), "stale");
  assert.equal(state({ ...known, online: false }), "ready");
  assert.equal(state({ ...known, failed: true, online: false }), "stale");
});

test("without content each reason has its own state", () => {
  assert.equal(state({ loading: true }), "loading");
  assert.equal(state({ failed: true }), "failed");
  assert.equal(state({ online: false }), "offline");
  assert.equal(state({ failed: true, online: false }), "offline");
  assert.equal(state({}), "empty");
  assert.equal(state({ filtered: true }), "no-match");
});

test("a refusal hides what was there before", () => {
  assert.equal(state({ failed: true, refused: true, known: true, empty: false }), "no-access");
});

test("initials work for any script", () => {
  assert.equal(initials("Nadia Berg"), "NB");
  assert.equal(initials("  ana-maria  de la  cruz "), "AC");
  assert.equal(initials("Björk"), "B");
  assert.equal(initials("李小龍"), "李");
  assert.equal(initials("(guest) Ørsted"), "GØ");
  assert.equal(initials("—"), "");
});

test("a person keeps one of six colours", () => {
  assert.equal(toneOf("nadia"), toneOf("nadia"));
  const tones = new Set(Array.from({ length: 200 }, (_, index) => toneOf(`person ${index}`)));
  assert.deepEqual([...tones].sort(), [1, 2, 3, 4, 5, 6]);
});
