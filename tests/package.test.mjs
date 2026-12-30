import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { create } from "tar";
import library from "../projects/jsy-angular/package.json" with { type: "json" };
import { verifyCss } from "../scripts/css.mjs";
import { buildNumber, inspectArchive } from "../scripts/verify-package.mjs";

const source = "projects/jsy-angular/src/button.ts";
const sourceMap = JSON.stringify({
  sources: [`../../../${source}`],
  sourcesContent: [await readFile(source, "utf8")],
});

// A small archive that passes, so each test changes exactly one thing.
function complete() {
  const files = { "README.md": "Start here", LICENSE: "MIT License" };
  const exports = { "./package.json": { default: "./package.json" } };
  for (const entry of Object.keys(library.exports)) {
    const name = `24vlh-jsy-angular${entry.slice(1).replace("/", "-")}`;
    exports[entry] = { default: `./fesm2022/${name}.mjs`, types: `./types/${name}.d.ts` };
    files[`fesm2022/${name}.mjs`] = 'import "./button-12345678.mjs";';
    files[`fesm2022/${name}.mjs.map`] = sourceMap;
    files[`types/${name}.d.ts`] = "export {};";
  }
  files["fesm2022/button-12345678.mjs"] = "export {};";
  files["fesm2022/button-12345678.mjs.map"] = sourceMap;
  files["package.json"] = JSON.stringify({ ...library, exports });
  return files;
}

async function pack(t, changes = {}) {
  const cwd = await mkdtemp(join(tmpdir(), "jsy-check-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const files = Object.entries({ ...complete(), ...changes }).filter(([, text]) => text !== null);
  for (const [name, text] of files) {
    await mkdir(join(cwd, "package", dirname(name)), { recursive: true });
    await writeFile(join(cwd, "package", name), text);
  }
  const archive = join(cwd, "test.tgz");
  const paths = files.map(([name]) => join("package", name));
  await create({ cwd, file: archive, gzip: true, portable: true }, paths);
  return readFile(archive);
}

const root = "fesm2022/24vlh-jsy-angular.mjs";

test("a complete archive passes", async (t) => {
  await inspectArchive(await pack(t));
});

const withPackage = (change) => ({
  "package.json": JSON.stringify({ ...JSON.parse(complete()["package.json"]), ...change }),
});

test("a build may carry its number", async (t) => {
  const version = `${library.version}-rc.1.build.7`;
  await inspectArchive(await pack(t, withPackage({ version })));
});

const big = "x".repeat(400_000);
const faults = [
  ["an unlisted file", { "notes.md": "none" }, /Unexpected archive entry/],
  ["a missing licence", { LICENSE: null }, /Missing archive entry LICENSE/],
  ["a module that no entry uses", { "fesm2022/tabs-12345678.mjs": "" }, /Unexpected archive entry/],
  ["a declaration that no entry uses", { "types/tabs-1.d.ts": "" }, /Unexpected archive entry/],
  ["a missing entry", { "types/24vlh-jsy-angular-forms.d.ts": null }, /Missing archive entry/],
  ["a missing shared module", { "fesm2022/button-12345678.mjs": null }, /Missing shared file/],
  [
    "another source in a source map",
    { [`${root}.map`]: sourceMap.replace("jsyButton", "changed") },
    /Source map differs from the library source/,
  ],
  [
    "an address in an allowed file",
    { "README.md": ["person", "example.invalid"].join("@") },
    /Email address/,
  ],
  ["another version", withPackage({ version: "1.0.1" }), /Unexpected version/],
  ["a number in another form", withPackage({ version: "1.0.0-7" }), /Unexpected version/],
  [
    "more than one build of JSY CSS",
    withPackage({ peerDependencies: { ...library.peerDependencies, "@24vlh/jsy-css": "^1.0.0" } }),
    assert.AssertionError,
  ],
  ["another identity", { "package.json": '{"name":"other"}' }, assert.AssertionError],
  ["the router outside the site entry", { [root]: 'import x from "@angular/router";' }, /match/],
  [
    "the CDK outside the testing entry",
    { "fesm2022/button-12345678.mjs": 'import "@angular/cdk/testing";' },
    /match/,
  ],
  [
    "a declaration that needs the CDK outside the testing entry",
    { "types/24vlh-jsy-angular.d.ts": 'import type { TestElement } from "@angular/cdk/testing";' },
    /match/,
  ],
  [
    "every entry that grew, not only the first",
    { [root]: big, "fesm2022/24vlh-jsy-angular-media.mjs": big },
    /: \. grew to 400\.\d KB, \.\/media grew to 400\.\d KB$/,
  ],
];
for (const [name, change, message] of faults) {
  test(`refuse ${name}`, async (t) => {
    await assert.rejects(inspectArchive(await pack(t, change)), message);
  });
}

test("the same source gets the same number on every computer", async () => {
  const lock = await readFile("projects/starter/pnpm-lock.yaml", "utf8");
  const [, named] = /^ {4}version: (1\.0\.0\S*)$/m.exec(lock);
  assert.equal(["1.0.0", buildNumber(undefined, false, lock)].filter(Boolean).join("-"), named);
  assert.equal(buildNumber("rc.9.build.7", false, lock), "rc.9.build.7");
  assert.equal(buildNumber("rc.9.build.7", true, lock), "rc.9.build.7");
  // A changed package never keeps the number of the one that was tested.
  assert.equal(buildNumber(undefined, true, lock), "");
  assert.equal(
    buildNumber(undefined, false, lock.replaceAll(/version: 1\.0\.0\S*/g, "version: 1.0.0")),
    "",
  );
  assert.throws(() => buildNumber(undefined, false, "lockfileVersion: 9"), /names no version/);
});

test("reject a missing or substituted CSS archive before installation", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "jsy-css-check-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const file = join(cwd, "preview.tgz");
  await assert.rejects(verifyCss(file), { code: "ENOENT" });
  await writeFile(file, "different build");
  await assert.rejects(verifyCss(file), /Unexpected JSY CSS archive/);
});
