import assert from "node:assert/strict";
import test from "node:test";
import {
  inspectionPreview,
  inspectSnapshot,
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
const action = { kind: "running", label: "Cancel", message: "Checking", attemptId: "b" };

test("a passing finding cannot replace the report conclusion", () => {
  assert.equal(inspectSnapshot(subject).report.conclusion.label, "Incomplete");
  assert.equal(retainFinding(report), "one");
  assert.equal(inspectSnapshot({ ...subject, action }).report, report);
  const empty = { ...report, findings: [] };
  assert.equal(inspectSnapshot({ ...subject, report: empty }).report, empty);
  assert.equal(retainFinding(empty), null);
  assert.equal(inspectSnapshot({ ...subject, report: null, action }).report, null);
  assert.throws(() => inspectSnapshot({ ...subject, report: null }));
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

test("reject unrelated evidence, duplicate keys and invalid status or progress", () => {
  for (const change of [
    { documentId: "new" },
    { revision: "r2" },
    { attemptId: " " },
    { findings: [first, first] },
    { findings: [{ ...first, evidence: [] }] },
    { findings: [{ ...first, evidence: [{ label: "Date", value: "" }] }] },
    { conclusion: { label: " " } },
    { conclusion: { label: "Unknown", tone: "other" } },
  ])
    assert.throws(() => inspectSnapshot({ ...subject, report: { ...report, ...change } }));
  for (const progress of [0, 0.5, 1, undefined])
    assert.equal(inspectSnapshot({ ...subject, action: { ...action, progress } }).report, report);
  for (const change of [
    { attemptId: "a" },
    { progress: -1 },
    { progress: 1.1 },
    { progress: Infinity },
    { progress: NaN },
  ])
    assert.throws(() => inspectSnapshot({ ...subject, action: { ...action, ...change } }));
});

test("preview requests carry the completed key and only the permitted scope", () => {
  assert.deepEqual(inspectionPreview(subject, "two", "report"), {
    ...key,
    scope: "report",
    findingId: null,
  });
  for (const scope of ["finding", "evidence"]) {
    assert.deepEqual(inspectionPreview(subject, "one", scope), { ...key, scope, findingId: "one" });
    for (const id of ["two", "obsolete", null])
      assert.equal(inspectionPreview(subject, id, scope), null);
  }
  for (const scope of ["report", "finding", "evidence"]) {
    assert.equal(inspectionPreview({ ...subject, action }, "one", scope), null);
    assert.equal(inspectionPreview({ ...subject, report: null }, "one", scope), null);
  }
});
