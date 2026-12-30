import assert from "node:assert/strict";
import test from "node:test";
import {
  expired,
  reservedReview,
  sameReview,
} from "../projects/jsy-angular/src/operations/review-state.ts";

const review = {
  reviewId: 1,
  target: "Harbour",
  scope: "All reports",
  actor: "Editor",
  revision: "Version 7",
  changes: [{ label: "Schedule", current: "Weekly", proposed: "Daily" }],
  consequences: ["Twelve people get it."],
  phrase: "Harbour",
  expiresAt: 100,
};

test("the whole decision must still match, even under the same ID", () => {
  assert.ok(sameReview(review, structuredClone(review)));
  for (const patch of [
    { reviewId: 2 },
    { target: "Lagoon" },
    { scope: "One report" },
    { actor: undefined },
    { revision: "Version 8" },
    { allowed: false },
    { phrase: undefined },
    { expiresAt: 200 },
    { blockers: ["Archive offline"] },
    { consequences: ["Nobody gets it."] },
    { consequences: undefined },
    { changes: [] },
    ...["label", "current", "proposed"].map((key) => ({
      changes: [{ ...review.changes[0], [key]: "Different" }],
    })),
  ])
    assert.equal(sameReview(review, { ...review, ...patch }), false, JSON.stringify(patch));
});

test("facts left out mean the same as empty ones", () => {
  const { consequences, ...short } = review;
  assert.ok(sameReview(short, { ...short, consequences: [], blockers: [], allowed: true }));
  assert.equal(consequences.length, 1);
});

test("a review without a deadline stays open, a wrong deadline does not", () => {
  assert.equal(expired({}, 100), false);
  assert.equal(expired({ expiresAt: 101 }, 100), false);
  for (const expiresAt of [100, 99, NaN, Infinity]) assert.ok(expired({ expiresAt }, 100));
});

test("an approved review is held until its attempt is over", () => {
  assert.equal(reservedReview(null), -1);
  const approved = { source: null, value: 4 };
  assert.equal(reservedReview("a", approved), 4);
  assert.equal(reservedReview("b", { source: "a", value: 4 }), 4);
  assert.equal(reservedReview(null, { source: "a", value: 4 }), -1);
});
