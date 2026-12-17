import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import { resolve } from "node:path";

export const cssArchive = resolve(".cache/jsy-css.tgz");
const commit = "782e3f0a40454be96b73b1ca4c861a5cc6ff2af6";
const expected = "d94f8f254807d6447b81b078d4b4d59847e47a8aa2e3ed73342d884e668cfcb2";
const guideStyle = resolve(".cache/guide/guide.css");
const guideDigest = "6a1c268212d70f2577db29b2ec6d3366477f4f3fd8e2bf0b582239b85bb49664";

export async function verifyCss(file = cssArchive, guide = guideStyle) {
  const digest = createHash("sha256")
    .update(await readFile(file))
    .digest("hex");
  assert.equal(digest, expected, "Unexpected JSY CSS archive");
  assert.equal(
    createHash("sha256")
      .update(await readFile(guide))
      .digest("hex"),
    guideDigest,
    "Unexpected JSY guide stylesheet. Run pnpm css.",
  );
  return digest;
}

// Temporary acquisition until the CSS preview has a registry release.
// The reference interface stays separate from the published component styles.
if (import.meta.main) {
  await mkdir(".cache/guide", { recursive: true });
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
    const guide = resolve(cwd, "docs/guide.css");
    console.log("Verified @24vlh/jsy-css SHA-256", await verifyCss(file, guide));
    await rename(guide, guideStyle);
    await rename(file, cssArchive);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
