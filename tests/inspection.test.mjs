import assert from "node:assert/strict";
import test from "node:test";
import {
  inspectionPreview,
  inspectionProgress,
  readInspection,
  retainFinding,
} from "../projects/jsy-angular/src/operations/inspection-state.ts";

const key = { documentId: "memo", revision: "r3", attemptId: "a" };
const first = {
  id: "one",
  label: "First",
  status: { label: "Passed", tone: "positive" },
  detail: "Covers r1 only",
  evidence: [{ label: "Revision", value: "r1" }],
  previewLabel: "Extract",
  evidencePreviewLabel: "Evidence",
};
const second = {
  id: "two",
  label: "Second",
  status: { label: "Missing" },
  detail: "Certificate missing",
};
const report = Object.freeze({
  ...key,
  conclusion: { label: "Incomplete", tone: "warning" },
  findings: [first, second],
  previewLabel: "Whole",
});
const subject = { documentId: "memo", revision: "r3", title: "Memo", report };

test("a passing finding cannot replace the conclusion of the report", () => {
  assert.equal(readInspection(subject).report, report);
  assert.equal(report.conclusion.label, "Incomplete");
  assert.equal(retainFinding(report), "one");
  const empty = { ...report, findings: [] };
  assert.equal(readInspection({ ...subject, report: empty }).report, empty);
  assert.equal(retainFinding(empty), null);
  assert.deepEqual(readInspection({ ...subject, report: null }), {
    report: null,
    foreign: false,
    problem: null,
  });
});

test("rechecks retain only the same finding on the same subject and revision", () => {
  const previous = { source: report, value: "two" };
  const again = { ...report, attemptId: "b", findings: [first, second] };
  assert.equal(retainFinding(again, previous), "two");
  assert.equal(retainFinding({ ...again, findings: [second, first] }, previous), "two");
  for (const change of [{ documentId: "new" }, { revision: "r4" }, { findings: [first] }])
    assert.equal(retainFinding({ ...again, ...change }, previous), "one");
  assert.equal(retainFinding(null, previous), null);
});

test("a wrong report from the server never stops the page", () => {
  for (const change of [{ documentId: "new" }, { revision: "r2" }]) {
    const read = readInspection({ ...subject, report: { ...report, ...change } });
    assert.equal(read.report, null);
    assert.equal(read.foreign, true);
    assert.match(read.problem, /another/);
  }
  const twice = readInspection({
    ...subject,
    report: { ...report, findings: [first, second, { ...first, label: "Again" }] },
  });
  assert.deepEqual(twice.report.findings, [first, second]);
  assert.equal(twice.foreign, false);
  assert.match(twice.problem, /same ID/);
  assert.deepEqual([0, 0.5, 1.2, -1, NaN, undefined].map(inspectionProgress), [
    0,
    0.5,
    1,
    0,
    null,
    null,
  ]);
});

test("preview requests carry the completed key and only the permitted scope", () => {
  assert.deepEqual(inspectionPreview(report, "two", "report"), {
    ...key,
    scope: "report",
    findingId: null,
  });
  for (const scope of ["finding", "evidence"]) {
    assert.deepEqual(inspectionPreview(report, "one", scope), { ...key, scope, findingId: "one" });
    for (const id of ["two", "obsolete", null])
      assert.equal(inspectionPreview(report, id, scope), null);
  }
  for (const scope of ["report", "finding", "evidence"])
    assert.equal(inspectionPreview(null, "one", scope), null);
});
