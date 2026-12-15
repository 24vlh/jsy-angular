import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { entries } from "tar";
import { assertPublicFile } from "./privacy.mjs";

const run = promisify(execFile);
const packageName = "@24vlh/jsy-angular";
const expected = ["package.json", "fesm2022/24vlh-jsy-angular.mjs", "types/24vlh-jsy-angular.d.ts"];

function checkManifest(pkg) {
  assert.equal(pkg.name, packageName);
  assert.equal(pkg.private, true, "Preview packages cannot be published");
  assert.equal(pkg.version, "0.0.0");
  assert.ok(
    !pkg.scripts &&
      !pkg.devDependencies &&
      !pkg.dependencies &&
      !pkg.optionalDependencies &&
      !pkg.bundledDependencies,
    "Unexpected package dependencies or scripts",
  );
  assert.deepEqual(pkg.peerDependencies, {
    "@angular/common": "^22.3.3",
    "@angular/core": "^22.3.3",
    "@24vlh/jsy-css": "0.0.0",
  });
  assert.deepEqual(pkg.exports, {
    ".": { default: `./${expected[1]}`, types: `./${expected[2]}` },
    "./package.json": { default: "./package.json" },
  });
}

export async function inspectArchive(archive) {
  const missing = new Set(expected.map((name) => `package/${name}`));
  for await (const item of entries(archive, { strict: true })) {
    if (item.type !== "File" || !missing.delete(item.path))
      throw new Error("Unexpected archive entry");
    if (item.uname || item.gname) throw new Error("Archive includes ownership metadata");
    const content = await item.bytes();
    assertPublicFile(item.path, content);
    if (item.path === "package/package.json")
      checkManifest(JSON.parse(new TextDecoder().decode(content)));
  }
  assert.equal(missing.size, 0, "Missing archive entries");
}

async function verifyConsumer(archive) {
  const cwd = await mkdtemp(join(tmpdir(), "jsy-consumer-"));
  try {
    // This preview has no runtime code that uses peers. Resolve only the local archive.
    await writeFile(
      join(cwd, "package.json"),
      JSON.stringify({ private: true, dependencies: { [packageName]: "file:./preview.tgz" } }),
    );
    await writeFile(join(cwd, "preview.tgz"), archive);
    await run(
      "pnpm",
      [
        "install",
        "--offline",
        "--store-dir",
        "./store",
        "--state-dir",
        "./state",
        "--ignore-scripts",
        "--no-frozen-lockfile",
        "--config.auto-install-peers=false",
      ],
      { cwd },
    );
    await run(
      process.execPath,
      ["--input-type=module", "-e", "await import('@24vlh/jsy-angular');"],
      { cwd },
    );
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const filename = resolve("dist/jsy-angular.tgz");
  await run("pnpm", ["--dir", "dist/jsy-angular", "pack", "--ignore-scripts", "--out", filename]);
  const archive = await readFile(filename);
  await inspectArchive(archive);
  await verifyConsumer(archive);
  console.log(
    "Verified",
    packageName,
    "SHA-256",
    createHash("sha256").update(archive).digest("hex"),
  );
}
