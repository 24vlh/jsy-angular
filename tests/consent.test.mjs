import assert from "node:assert/strict";
import test from "node:test";
import {
  answerAlso,
  answerWith,
  openPurposes,
  readAnswer,
  sameAnswer,
} from "../projects/jsy-angular/src/consent/consent-state.ts";

const now = Date.parse("2026-12-24T12:00:00Z");
const terms = { purposes: ["films", "visits"], version: 2 };

test("an answer comes back from the store as it was given", () => {
  const answer = answerWith(terms, ["films"], now);
  assert.deepEqual(answer, {
    allowed: ["films"],
    refused: ["visits"],
    version: 2,
    date: "2026-12-24T12:00:00.000Z",
  });
  assert.deepEqual(readAnswer(JSON.stringify(answer), terms, now), answer);
  assert.deepEqual(openPurposes(terms.purposes, answer), []);
});

test("another version, an old date and damaged data count as no answer", () => {
  const text = JSON.stringify(answerWith(terms, ["films"], now));
  assert.equal(readAnswer(text, { ...terms, version: 3 }, now), null);
  assert.equal(readAnswer(text, { ...terms, days: 180 }, now + 181 * 86_400_000), null);
  assert.notEqual(readAnswer(text, { ...terms, days: 180 }, now + 179 * 86_400_000), null);
  for (const damaged of [null, "", "{", "null", "7", '{"version":2}', '{"version":2,"date":"x"}'])
    assert.equal(readAnswer(damaged, terms, now), null, String(damaged));
});

test("a refusal wins nothing by being written twice, and strange names are dropped", () => {
  const text = JSON.stringify({
    allowed: ["films", 4, null],
    refused: ["films", "visits"],
    version: 2,
    date: "2026-12-24T12:00:00Z",
  });
  const answer = readAnswer(text, terms, now);
  assert.deepEqual(answer.allowed, ["films"]);
  assert.deepEqual(answer.refused, ["visits"]);
});

test("a purpose that was added later is open, and the others keep their answer", () => {
  const answer = answerWith(terms, ["films"], now);
  assert.deepEqual(openPurposes(["films", "visits", "maps"], answer), ["maps"]);
  assert.deepEqual(openPurposes(terms.purposes, null), terms.purposes);
});

test("allowing one film says nothing about the rest", () => {
  const first = answerAlso(terms, null, "films", now);
  assert.deepEqual(first.allowed, ["films"]);
  assert.deepEqual(openPurposes(terms.purposes, first), ["visits"]);
  const changed = answerAlso(terms, answerWith(terms, [], now), "films", now);
  assert.deepEqual(changed.allowed, ["films"]);
  assert.deepEqual(changed.refused, ["visits"]);
  // Nobody was asked about the others again, so their answer does not become younger.
  const later = answerAlso(terms, changed, "films", now + 86_400_000);
  assert.ok(sameAnswer(later, changed));
  // Only purposes that the page names can be allowed.
  assert.deepEqual(answerWith(terms, ["other"], now).allowed, []);
});
