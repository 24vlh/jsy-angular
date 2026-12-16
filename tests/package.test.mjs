import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { create } from "tar";
import { verifyCss } from "../scripts/css.mjs";
import { inspectArchive } from "../scripts/verify-package.mjs";

async function candidate(t, file, content) {
  const cwd = await mkdtemp(join(tmpdir(), "jsy-check-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await mkdir(join(cwd, "package"));
  await writeFile(join(cwd, "package", file), content);
  const archive = join(cwd, "test.tgz");
  await create({ cwd, file: archive, gzip: true, portable: true }, [`package/${file}`]);
  return readFile(archive);
}

test("unlisted files cannot enter an archive", async (t) => {
  await assert.rejects(
    inspectArchive(await candidate(t, "notes.md", "none")),
    /Unexpected archive entry/,
  );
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
