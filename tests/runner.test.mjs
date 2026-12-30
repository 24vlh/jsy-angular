import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { groups, named, share } from "./runner.mjs";
import { together } from "./together.mjs";

test("every file with browser checks can be loaded", async () => {
  // Its first run is otherwise the one in a browser, where one wrong name stops all checks.
  assert.ok(Object.keys(await groups("parts/checks")).length > 20);
  assert.ok(Object.keys(await groups("guide")).length > 20);
});

test("no check is left out in silence", async () => {
  const cases = [{ name: "a menu opens" }, { name: "a menu closes" }];
  assert.deepEqual(named([], cases), cases);
  assert.deepEqual(named(["closes"], cases), [cases[1]]);
  assert.throws(() => named(["opens", "folds"], cases), /No check has "folds" in its name/);

  const folder = await mkdtemp(join(tmpdir(), "checks-"));
  try {
    await writeFile(join(folder, "one.mjs"), "export const checks = {};");
    assert.deepEqual(Object.keys(await groups(folder)), ["one"]);
    await writeFile(join(folder, "two.mjs"), "export default {};");
    await assert.rejects(groups(folder), /two\.mjs exports no "checks"/);
  } finally {
    await rm(folder, { recursive: true });
  }
});

test("the parts of a divided test hold every check once", () => {
  const cases = Array.from({ length: 11 }, (_, index) => ({ name: `check ${index}` }));
  const parts = ["0/3", "1/3", "2/3"].map((which) => share(cases, which));
  assert.deepEqual(new Set(parts.flat()), new Set(cases));
  assert.equal(parts.flat().length, cases.length);
  assert.deepEqual(share(cases, "0/1"), cases);
  for (const wrong of ["3/3", "1", "-1/3", "a/b"])
    assert.throws(() => share(cases, wrong), /is no part/);
});

test("a divided test with a gap is not complete", () => {
  const all = ["a", "b", "c"];
  const list = (test, share, results) => ({ browser: "webkit", test, share, all, results });
  const guide = list("guide", "0/1", { a: "passed", b: "passed", c: "passed" });
  const first = list("parts", "0/2", { a: "passed", c: "left out: no finger" });
  const second = list("parts", "1/2", { b: "Error: too late" });
  const faults = (lists, browsers = ["webkit"]) => together(lists, browsers).faults;

  // A check that failed is counted and named. Its own part is red already.
  assert.deepEqual(together([first, second, guide], ["webkit"]), {
    faults: [],
    says: [
      "webkit, parts: 1 of 3 passed, 1 left out, 1 failed",
      "  left out: c",
      "  failed: b",
      "webkit, guide: 3 of 3 passed, 0 left out, 0 failed",
    ],
  });
  assert.deepEqual(faults([first, guide]), [
    "webkit, parts: part 2 of 2 left 0 lists",
    'webkit, parts: "b" ran 0 times',
  ]);
  assert.match(
    faults([first, first, second, guide]).join(),
    /part 1 of 2 left 2 lists.*"a" ran 2 times/,
  );
  assert.match(
    faults([first, { ...second, all: ["a", "b"] }, guide]).join(),
    /know different checks/,
  );
  assert.match(
    faults([first, { ...second, results: { b: "passed", d: "passed" } }, guide]).join(),
    /"d" stands in no list/,
  );
  assert.deepEqual(faults([first, second]), ["webkit, guide: no part left a list"]);
  assert.equal(faults([first, second, guide], ["webkit", "firefox"]).length, 2);
  // A film that is missing belongs to no check, and the run would look complete without it.
  assert.deepEqual(
    faults([first, { ...second, outside: ["Error: no film\n    at route"] }, guide]),
    ["webkit, parts: an error outside a check: Error: no film"],
  );
});
