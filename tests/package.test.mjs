import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { create } from "tar";
import { verifyCss } from "../scripts/css.mjs";
import { inspectArchive } from "../scripts/verify-package.mjs";

async function candidate(t, file, content, ...extra) {
  const cwd = await mkdtemp(join(tmpdir(), "jsy-check-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const paths = [file, ...extra].map((name) => join("package", name));
  for (const path of paths) {
    await mkdir(join(cwd, dirname(path)), { recursive: true });
    await writeFile(join(cwd, path), content);
  }
  const archive = join(cwd, "test.tgz");
  await create({ cwd, file: archive, gzip: true, portable: true }, paths);
  return readFile(archive);
}

test("unlisted files cannot enter an archive", async (t) => {
  await assert.rejects(
    inspectArchive(await candidate(t, "notes.md", "none")),
    /Unexpected archive entry/,
  );
});

for (const name of ["button", "dialog", "field", "tabs"]) {
  test(`reject duplicate ${name} modules and substituted source maps`, async (t) => {
    for (const suffix of ["", ".map"]) {
      const archive = await candidate(
        t,
        `fesm2022/${name}-12345678.mjs`,
        "export {};",
        `fesm2022/${name}-abcdef01.mjs${suffix}`,
      );
      await assert.rejects(inspectArchive(archive), /Unexpected archive entry/);
    }
  });
}

test("reject additional shared dialog declarations", async (t) => {
  const archive = await candidate(
    t,
    "types/dialog-12345678.d.ts",
    "export {};",
    "types/dialog-abcdef01.d.ts",
  );
  await assert.rejects(inspectArchive(archive), /Unexpected archive entry/);
});

test("restricted content fails even in an allowed file", async (t) => {
  const content = JSON.stringify({ name: ["person", "example.invalid"].join("@") });
  await assert.rejects(
    inspectArchive(await candidate(t, "package.json", content)),
    /Email address/,
  );
});

test("a package with a different identity fails", async (t) => {
  await assert.rejects(
    inspectArchive(await candidate(t, "package.json", '{"name":"other"}')),
    assert.AssertionError,
  );
});

test("reject a missing or substituted CSS archive before installation", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "jsy-css-check-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const file = join(cwd, "preview.tgz");
  await assert.rejects(verifyCss(file), { code: "ENOENT" });
  await writeFile(file, "different build");
  await assert.rejects(verifyCss(file), /Unexpected JSY CSS archive/);
});
