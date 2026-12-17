import assert from "node:assert/strict";
import test from "node:test";
import { answerFeedback, optionIds } from "../projects/jsy-angular/src/content/question-state.ts";

const chart = {
  id: "height",
  prompt: "Units?",
  options: [
    { id: "s", label: "Seconds" },
    { id: "m", label: "Metres" },
  ],
};
const mark = { id: "m", state: "correct" };

test("answer cards need distinct option identities within a question", () => {
  assert.deepEqual(optionIds(chart), ["s", "m"]);
  assert.throws(() => optionIds({ ...chart, id: " " }));
  for (const options of [[], [{ id: " " }], [...chart.options, chart.options[0]]])
    assert.throws(() => optionIds({ ...chart, options }));
});

test("inconsistent results fail together without retaining a partial answer", () => {
  for (const invalid of [mark, { id: "other", state: "correct" }, { id: "s", state: "unknown" }])
    assert.equal(
      answerFeedback(optionIds(chart), { message: "Check again", marks: [mark, invalid] }),
      null,
    );
  for (const value of [null, { message: "  ", marks: [mark] }])
    assert.equal(answerFeedback(optionIds(chart), value), null);
});

test("marks come only from the host and stay bound to option IDs", () => {
  const result = {
    message: "Consider both axes.",
    marks: [{ ...mark }, { id: "s", state: "missed" }],
  };
  const feedback = answerFeedback(["s", "m", "a"], result);
  result.marks[0].state = "incorrect";
  assert.deepEqual(feedback, {
    message: result.message,
    marks: new Map([
      ["m", "correct"],
      ["s", "missed"],
    ]),
  });
});
