import assert from "node:assert/strict";
import test from "node:test";
import { tellDeveloper } from "../projects/jsy-angular/src/problem.ts";

test("a developer reads each fault once, however often the data comes", (t) => {
  const { mock } = t.mock.method(console, "error", () => {});
  for (let count = 0; count < 3; count++) tellDeveloper("The lamp has no reading.");
  tellDeveloper("The pump has no reading.");
  assert.deepEqual(
    mock.calls.map(({ arguments: [text] }) => text),
    ["The lamp has no reading.", "The pump has no reading."],
  );
});
