import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import { resolve } from "node:path";

export const cssArchive = resolve(".cache/jsy-css.tgz");
const commit = "0b8a7560c77e63848438745fa491fae0ae5969b6";
const expected = "5f547db6fb029ac0e69b8f99d44d75866a6902fff8d7961ed37a691abef2136c";

export async function verifyCss(file = cssArchive) {
  const digest = createHash("sha256")
    .update(await readFile(file))
    .digest("hex");
  assert.equal(digest, expected, "Unexpected JSY CSS archive");
  return digest;
}

// Temporary acquisition until the CSS preview has a registry release.
// Only the checksum-verified tarball survives the build.
if (import.meta.main) {
  await mkdir(".cache", { recursive: true });
  const cwd = await mkdtemp(resolve(".cache/css-"));
  const run = (tool, ...args) => execFileSync(tool, args, { cwd, stdio: "inherit" });
  try {
    run("git", "init", "-q");
    run("git", "fetch", "--depth=1", "https://github.com/24vlh/jsy-css.git", commit);
    run("git", "checkout", "-q", "--detach", commit);
    run("pnpm", "install", "--frozen-lockfile", "--ignore-scripts");
    run("pnpm", "build");
    const file = resolve(cwd, "preview.tgz");
    run("pnpm", "--dir", "dist/jsy-css", "pack", "--ignore-scripts", "--out", file);
    console.log("Verified @24vlh/jsy-css SHA-256", await verifyCss(file));
    await rename(file, cssArchive);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
