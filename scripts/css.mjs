import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { resolve } from "node:path";
import { entries } from "tar";
import library from "../projects/jsy-angular/package.json" with { type: "json" };

export const cssArchive = resolve(".cache/jsy-css.tgz");
// The one build of JSY CSS that this source was made and tested with.
export const cssVersion = library.peerDependencies["@24vlh/jsy-css"];
const expected = "2abec24d7912946ba4aa52f0bd42d19c4bdcefad568ca0a9d5f7634ac9915b9f";
const guideStyle = resolve(".cache/guide/guide.css");
const guideDigest = "f6128551a22a8b35546713e312cce6ba480cb50e432228a11574dc00c462107f";

const films = resolve(".cache/guide/films");
const filmDigests = {
  "north-basin.png": "1b214413ee903dc1d98a546b0e574e70d34480e0a7639a296fe8c5126e1cf762",
  "north-basin.webm": "487f0104654750df15a4d3fbca29f00e8d332528355dcd97cffa6ed426ca3c70",
  "outer-pier.png": "5c4e7dc0caba610a4bfcf9c6bbb60e5fbfb10732f619f307a78ec83a26c4aece",
  "outer-pier.webm": "a8faae306c30b9027426ce29df167e1579bf38bfe24feabaf6aa67d0838f28a1",
  "south-quay.png": "a51bf7d5dde988080a5239e7031c2fc0640003c6cd0c4bb465c75d1c112fdf82",
  "south-quay.webm": "e341b98f5962abb1965d1422b2560d7aa727d8ef20e65262d711cd32b8e027b9",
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

async function versionOf(archive) {
  for await (const item of entries(await readFile(archive), { strict: true }))
    if (item.path === "package/package.json")
      return JSON.parse(new TextDecoder().decode(await item.bytes())).version;
}

export async function verifyCss(file = cssArchive, guide = guideStyle, media = films) {
  const digest = createHash("sha256")
    .update(await readFile(file))
    .digest("hex");
  assert.equal(digest, expected, "Unexpected JSY CSS archive");
  assert.equal(await versionOf(file), cssVersion, "The package names another build of JSY CSS");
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

async function download(url, file) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`Could not download ${url} (HTTP ${response.status})`);
  await writeFile(file, new Uint8Array(await response.arrayBuffer()));
}

// The library type-checks against the same icon group the consumers install.
async function coreIcons(archive, cwd) {
  const names = new Set(["core.js", "core.d.ts"]);
  for await (const item of entries(await readFile(archive), { strict: true })) {
    const name = item.path.replace("package/icons/", "");
    if (names.delete(name)) await writeFile(resolve(cwd, name), await item.bytes());
  }
  assert.equal(names.size, 0, "Missing Core icons in JSY CSS");
}

if (import.meta.main) {
  // The tag names the candidate, and its files also carry the number of their build.
  const tag = `v${cssVersion.replace(/\.build\.\d+$/, "")}`;
  const release = `https://github.com/24vlh/jsy-css/releases/download/${tag}`;
  const docs = `https://raw.githubusercontent.com/24vlh/jsy-css/${tag}/docs`;
  // A folder with the same files can replace the download, for example before a release is public.
  const [folder] = process.argv.slice(2);
  const obtain = (url, name, file) =>
    folder ? copyFile(resolve(folder, name), file) : download(`${url}/${name}`, file);
  await mkdir(films, { recursive: true });
  const cwd = await mkdtemp(resolve(".cache/css-"));
  try {
    const file = resolve(cwd, "jsy-css.tgz");
    const guide = resolve(cwd, "guide.css");
    const media = resolve(cwd, "films");
    await mkdir(media);
    await obtain(release, `jsy-css-${cssVersion}.tgz`, file);
    await obtain(docs, "guide.css", guide);
    for (const name of Object.keys(filmDigests))
      await obtain(docs, `films/${name}`, resolve(media, name));
    console.log("Verified @24vlh/jsy-css SHA-256", await verifyCss(file, guide, media));
    await coreIcons(file, cwd);
    for (const name of Object.keys(filmDigests))
      await rename(resolve(media, name), resolve(films, name));
    for (const name of ["core.js", "core.d.ts"])
      await rename(resolve(cwd, name), resolve(".cache", name));
    await rename(guide, guideStyle);
    await rename(file, cssArchive);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
