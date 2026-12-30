import assert from "node:assert/strict";
import test from "node:test";
import {
  answerFeedback,
  questionKey,
  questionOptions,
} from "../projects/jsy-angular/src/content/question-state.ts";

const chart = {
  id: "height",
  prompt: "Units?",
  options: [
    { id: "s", label: "Seconds" },
    { id: "m", label: "Metres" },
  ],
};
const mark = { id: "m", state: "correct" };

test("a repeated or empty option is left out", (t) => {
  t.mock.method(console, "error", () => {});
  const ids = (options) => questionOptions({ ...chart, options }).map((option) => option.id);
  assert.deepEqual(ids(chart.options), ["s", "m"]);
  assert.deepEqual(ids([{ id: " " }, ...chart.options, chart.options[0]]), ["s", "m"]);
  assert.deepEqual(ids(undefined), []);
});

test("only another question clears an answer", () => {
  assert.equal(questionKey(chart), questionKey(structuredClone(chart)));
  assert.equal(questionKey(chart), questionKey({ ...chart, prompt: "Which unit?" }));
  assert.notEqual(questionKey(chart), questionKey({ ...chart, id: "time" }));
  assert.notEqual(questionKey(chart), questionKey({ ...chart, options: chart.options.slice(1) }));
});

test("inconsistent results fail together without retaining a partial answer", () => {
  const ids = ["s", "m"];
  for (const invalid of [mark, { id: "other", state: "correct" }, { id: "s", state: "unknown" }])
    assert.equal(answerFeedback(ids, { message: "Check again", marks: [mark, invalid] }), null);
  for (const value of [null, { message: "  ", marks: [mark] }])
    assert.equal(answerFeedback(ids, value), null);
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
