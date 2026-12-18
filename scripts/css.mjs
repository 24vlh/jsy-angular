import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rename, rm } from "node:fs/promises";
import { resolve } from "node:path";

export const cssArchive = resolve(".cache/jsy-css.tgz");
const commit = "e542540dfc7161bd8ff2f401cab8d4154fbded50";
const expected = "653f048a9b03f3b0367d18b4e0ab88057a182285dda18540f821178cedb8cd1b";
const guideStyle = resolve(".cache/guide/guide.css");
const guideDigest = "3491426f646d2b2653c8bdcdc7ba528543b68d3ff3a21b0500451caede77cc0a";

const films = resolve(".cache/guide/films");
const filmDigests = {
  "north-basin.png": "1b214413ee903dc1d98a546b0e574e70d34480e0a7639a296fe8c5126e1cf762",
  "north-basin.webm": "a5dc6406585be5d3f07d333c5e3f65f3affd6285d43736f2bfe76d5828bb208b",
  "outer-pier.png": "5c4e7dc0caba610a4bfcf9c6bbb60e5fbfb10732f619f307a78ec83a26c4aece",
  "outer-pier.webm": "710fd398bec48403835f5666d680ecb5ee8fe4bc80226a20c4f1cdeafe649981",
  "south-quay.png": "a51bf7d5dde988080a5239e7031c2fc0640003c6cd0c4bb465c75d1c112fdf82",
  "south-quay.webm": "a63216a3317ce6a815bbd92deab2faa6ede649470ea24b44ac4aa6c9ff61928c",
};

export async function verifyFilms(directory = films) {
  const names = Object.keys(filmDigests);
  assert.deepEqual(
    (await readdir(directory)).sort(),
    names,
    "Unexpected guide media. Run pnpm css.",
  );
  for (const name of names) {
    const digest = createHash("sha256")
      .update(await readFile(resolve(directory, name)))
      .digest("hex");
    assert.equal(digest, filmDigests[name], "Unexpected guide film or poster. Run pnpm css.");
  }
}

export async function verifyCss(file = cssArchive, guide = guideStyle, media = films) {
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
  await verifyFilms(media);
  return digest;
}

// Reproduce the pinned package and obtain guide assets from the same commit.
// The reference interface stays separate from the published component styles.
if (import.meta.main) {
  await mkdir(films, { recursive: true });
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
    const media = resolve(cwd, "docs/films");
    console.log("Verified @24vlh/jsy-css SHA-256", await verifyCss(file, guide, media));
    for (const name of Object.keys(filmDigests))
      await rename(resolve(media, name), resolve(films, name));
    // Type-check the library against the same group consumers import from the CSS peer.
    await rename(resolve(cwd, "dist/jsy-css/icons/core.json"), resolve(".cache/core.json"));
    await rename(guide, guideStyle);
    await rename(file, cssArchive);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
