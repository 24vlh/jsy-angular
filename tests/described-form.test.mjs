import assert from "node:assert/strict";
import test from "node:test";
import { signal } from "@angular/core";
import {
  describedFault,
  JsyDescribedForm,
} from "../projects/jsy-angular/src/described/described-form-state.ts";

const describedForm = (fields, options) => new JsyDescribedForm("it", fields, options);
const WAYS = [
  { id: "cable", label: "By cable" },
  { id: "radio", label: "By radio" },
  { id: "smoke", label: "By smoke", disabled: true },
];
const FIELDS = [
  { kind: "choice", name: "way", label: "Way", options: WAYS },
  { kind: "number", name: "port", label: "Port", min: 1, max: 99, when: { way: ["cable"] } },
  { kind: "text", name: "host", label: "Host", when: { port: [80, 88] } },
  { kind: "text", name: "note", label: "Note", optional: true },
];
const names = (list) => list.map(({ name }) => name);

test("a field applies only while the fields it depends on have a fitting value and apply too", () => {
  const form = describedForm(FIELDS);
  assert.deepEqual(names(form.fields()), ["way", "note"]);
  form.set("way", "cable");
  assert.deepEqual(names(form.fields()), ["way", "port", "note"]);
  form.set("port", 80);
  assert.deepEqual(names(form.fields()), ["way", "port", "host", "note"]);
  // The port keeps its number but does not apply any more, so the host has nothing to stand on.
  form.set("way", "radio");
  assert.equal(form.values().port, 80);
  assert.deepEqual(names(form.fields()), ["way", "note"]);
});

test("a value that no longer applies is kept and never part of the result", () => {
  const form = describedForm(FIELDS);
  form.set("way", "cable");
  form.set("port", 80);
  form.set("host", "north");
  assert.deepEqual(form.result(), { way: "cable", port: 80, host: "north", note: "" });
  form.set("way", "radio");
  assert.deepEqual(form.result(), { way: "radio", note: "" });
  form.set("way", "cable");
  assert.deepEqual(form.result(), { way: "cable", port: 80, host: "north", note: "" });
});

test("there is no result while something is missing or wrong, and each problem has its field", () => {
  const form = describedForm(FIELDS);
  assert.equal(form.result(), null);
  assert.deepEqual(
    form.problems().map(({ name, kind, label }) => [name, kind, label]),
    [["way", "required", "Way"]],
  );
  form.set("way", "cable");
  form.set("port", 100);
  assert.deepEqual(
    form.problems().map(({ name, kind, max }) => [name, kind, max]),
    [["port", "max", 99]],
  );
  form.set("port", 7);
  assert.deepEqual(form.problems(), []);
});

test("an option that is not offered, or not now, is no answer", () => {
  const offered = signal([]);
  const form = describedForm(
    () => [{ kind: "choice", name: "way", label: "Way", options: offered() }],
    { given: () => ({ way: "radio" }) },
  );
  assert.equal(form.values().way, null);
  assert.equal(form.result(), null);
  offered.set(WAYS);
  assert.deepEqual(form.result(), { way: "radio" });
  form.set("way", "smoke");
  assert.equal(form.result(), null);
});

const fault = (field, value) => {
  const { kind, message } = describedFault({ name: "it", label: "It", ...field }, value) ?? {};
  return message ?? kind ?? null;
};

test("a number says which limit it breaks", () => {
  const count = { kind: "number", min: 2, max: 8 };
  assert.equal(fault(count, null), "required");
  assert.equal(fault({ ...count, optional: true }, null), null);
  assert.equal(fault(count, 1), "min");
  assert.equal(fault(count, 9), "max");
  assert.equal(fault(count, 2.5), "whole");
  assert.equal(fault(count, 8), null);
  assert.equal(fault({ kind: "number" }, 0), null);
  const depth = { kind: "number", min: 0.1, step: 0.1 };
  assert.equal(fault(depth, 0.7), null);
  assert.equal(fault(depth, 0.75), "step");
  assert.equal(fault({ ...depth, step: "any" }, 0.75), null);
});

test("a text fits as a whole, and the application says why it does not", () => {
  const host = { kind: "text", pattern: "[a-z]+|[0-9]+", wrong: "Only letters or only digits." };
  assert.equal(fault(host, "north"), null);
  assert.equal(fault(host, "north 4"), "Only letters or only digits.");
  assert.equal(fault({ ...host, wrong: undefined }, "north4"), "invalid");
  assert.equal(fault(host, "  "), "required");
  assert.equal(fault({ ...host, missing: "Name the pier." }, ""), "Name the pier.");
  assert.equal(fault({ kind: "text", maxLength: 4 }, "north"), "maxLength");
  const own = {
    kind: "text",
    check: (value) => (value === "admin" ? "That name is taken." : null),
  };
  assert.equal(fault(own, "admin"), "That name is taken.");
  assert.equal(fault(own, "north"), null);
});

test("a box is never missing, but the application can ask for a yes", () => {
  assert.equal(fault({ kind: "box" }, false), null);
  const agreed = { kind: "box", check: (yes) => (yes ? null : "Read the rules first.") };
  assert.equal(fault(agreed, false), "Read the rules first.");
  assert.equal(fault(agreed, true), null);
});

test("a file that is too large, of another type or one too many stops the form", () => {
  const file = (name, size = 10) => ({ name, type: "", size });
  const key = { kind: "file", accept: ".key", maxSize: 100 };
  assert.equal(fault(key, []), "required");
  assert.equal(fault(key, [file("a.key")]), null);
  assert.equal(fault(key, [file("a.txt")]), "file");
  assert.equal(fault(key, [file("a.key", 101)]), "file");
  assert.equal(fault(key, [file("a.key"), file("b.key")]), "file");
  assert.equal(fault({ ...key, multiple: true }, [file("a.key"), file("b.key")]), null);
  assert.equal(
    fault({ ...key, multiple: true, maxFiles: 1 }, [file("a.key"), file("b.key")]),
    "file",
  );
});

test("a kind of the application is missing while it holds what stands for nothing", () => {
  const shelf = { kind: "own", own: "shelf", empty: 0 };
  assert.equal(fault(shelf, 0), "required");
  assert.equal(fault({ ...shelf, optional: true }, 0), null);
  assert.equal(fault(shelf, 3), null);
  const form = describedForm([{ ...shelf, name: "place", label: "Place" }]);
  assert.equal(form.values().place, 0);
});

test("a later answer fills what nobody touched, and another subject starts anew", () => {
  const known = signal(null);
  const pier = signal(1);
  const form = describedForm(
    [
      { kind: "text", name: "host", label: "Host" },
      { kind: "text", name: "note", label: "Note" },
    ],
    { given: known, subject: pier },
  );
  form.set("host", "mine");
  known.set({ host: "north", note: "windy" });
  assert.deepEqual(form.result(), { host: "mine", note: "windy" });
  form.set("note", "");
  assert.equal(form.check(), false);
  assert.deepEqual([...form.shown()], ["note"]);
  known.set({ host: "south", note: "" });
  pier.set(2);
  assert.deepEqual(form.values(), { host: "south", note: "" });
  assert.deepEqual([...form.shown()], []);
});

test("a check shows every problem, and a field that comes back starts without one", () => {
  const form = describedForm(FIELDS);
  form.set("way", "cable");
  assert.equal(form.check(), false);
  assert.deepEqual([...form.shown()], ["port"]);
  assert.equal(form.attempts(), 1);
  form.set("way", "radio");
  assert.equal(form.check(), true);
  // The page reads this with every change.
  assert.deepEqual([...form.shown()], []);
  assert.equal(form.attempts(), 1);
  form.set("way", "cable");
  assert.deepEqual([...form.shown()], []);
});

test("a number that nobody can read stops the form until it is corrected or its field goes", () => {
  const form = describedForm(FIELDS);
  form.set("way", "cable");
  form.set("port", 80);
  form.set("host", "north");
  form.unread("port");
  assert.equal(form.values().port, null);
  assert.deepEqual(names(form.problems()), ["port"]);
  assert.equal(form.problems()[0].kind, "number");
  // Half a number moves nothing in the form.
  assert.deepEqual(names(form.fields()), ["way", "port", "host", "note"]);
  // The same number again counts again.
  form.set("port", 80);
  assert.deepEqual(form.problems(), []);
  form.unread("port");
  form.set("way", "radio");
  assert.deepEqual(form.result(), { way: "radio", note: "" });
  form.set("way", "cable");
  assert.equal(form.values().port, 80);
});

test("a mistake in the description shows at once", () => {
  const box = (name, when) => ({ kind: "box", name, label: name, when });
  const read =
    (...fields) =>
    () =>
      describedForm(fields).fields();
  assert.throws(read(box("a"), box("a")), /share a name/);
  assert.throws(read(box("a", { b: [true] })), /"a" depends on "b", which is not described/);
  assert.throws(
    read(box("a", { b: [true] }), box("b", { a: [true] })),
    /wait for each other: a, b, a/,
  );
});
