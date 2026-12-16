import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { entries } from "tar";
import { cssArchive, verifyCss } from "./css.mjs";
import { assertPublicFile } from "./privacy.mjs";

const run = promisify(execFile);
const packageName = "@24vlh/jsy-angular";
const entryPoints = {
  ".": "24vlh-jsy-angular",
  "./forms": "24vlh-jsy-angular-forms",
  "./operations": "24vlh-jsy-angular-operations",
};
const expected = [
  "package.json",
  ...Object.values(entryPoints).flatMap((name) => [
    `fesm2022/${name}.mjs`,
    `types/${name}.d.ts`,
    `fesm2022/${name}.mjs.map`,
  ]),
];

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
    ...Object.fromEntries(
      Object.entries(entryPoints).map(([entry, name]) => [
        entry,
        { default: `./fesm2022/${name}.mjs`, types: `./types/${name}.d.ts` },
      ]),
    ),
    "./package.json": { default: "./package.json" },
  });
}

export async function inspectArchive(archive) {
  const missing = new Set(expected.map((name) => `package/${name}`));
  // All public entries share one generated button module. Require the exact
  // same module in their imports, the archive and its corresponding source map.
  let shared;
  const imports = [];
  for await (const item of entries(archive, { strict: true })) {
    const button = /^package\/fesm2022\/(button-[\w-]{8}\.mjs)(\.map)?$/.exec(item.path);
    if (button && !shared) {
      missing.add(`package/fesm2022/${button[1]}`);
      missing.add(`package/fesm2022/${button[1]}.map`);
      shared = button[1];
    }
    if (item.type !== "File" || !missing.delete(item.path))
      throw new Error("Unexpected archive entry");
    if (item.uname || item.gname) throw new Error("Archive includes ownership metadata");
    const content = await item.bytes();
    assertPublicFile(item.path, content);
    if (item.path.endsWith(".mjs") && !button) {
      const match = /from "\.\/(button-[\w-]{8}\.mjs)"/.exec(new TextDecoder().decode(content));
      imports.push(match?.[1]);
    }
    if (item.path.endsWith(".map")) {
      const map = JSON.parse(new TextDecoder().decode(content));
      for (const source of map.sources)
        assert.match(source, /^(?:\.\.\/)+projects\/jsy-angular\/src\/[\w/-]+\.ts$/);
    }
    if (item.path === "package/package.json")
      checkManifest(JSON.parse(new TextDecoder().decode(content)));
  }
  assert.equal(missing.size, 0, "Missing archive entries");
  assert.ok(shared, "Missing shared button");
  assert.ok(
    imports.length === Object.keys(entryPoints).length && imports.every((name) => name === shared),
    "Button module mismatch",
  );
}

async function verifyConsumer() {
  console.log("CSS peer SHA-256", await verifyCss());
  const cwd = resolve("projects/docs");
  // Refresh only on explicit adoption. CI installs the reviewed pair offline.
  const flags = [
    "--ignore-scripts",
    "--strict-peer-dependencies",
    "--config.auto-install-peers=false",
  ];
  const lock = join(cwd, "pnpm-lock.yaml");
  const previous = process.argv.includes("--adopt") ? await readFile(lock) : null;
  try {
    // The tools installation cached the tarballs. Check registry policy metadata
    // for the consumer lock without unlinking packages used by a running preview.
    if (previous) await rm(lock);
    await run(
      "pnpm",
      [
        "install",
        ...flags,
        "--lockfile-only",
        previous ? "--no-frozen-lockfile" : "--frozen-lockfile",
      ],
      { cwd },
    );
    await run("pnpm", ["install", ...flags, "--offline", "--frozen-lockfile"], { cwd });
    await checkInstallation(cwd);
  } catch (error) {
    if (previous) await writeFile(lock, previous);
    throw error;
  }
}

async function checkInstallation(cwd) {
  const consumer = createRequire(join(cwd, "package.json"));
  const entriesToCheck = Object.keys(entryPoints).map((entry) => packageName + entry.slice(1));
  const css = "@24vlh/jsy-css/foundation.css";
  for (const id of [
    ...entriesToCheck,
    css,
    "@angular/core",
    "@angular/common",
    "@angular/platform-browser",
    "@angular/router",
  ]) {
    assert.ok(
      consumer.resolve(id).startsWith(join(cwd, "node_modules/")),
      `Missing isolated install of ${id}`,
    );
  }
  for (const entry of entriesToCheck) {
    const library = createRequire(consumer.resolve(entry));
    for (const peer of [css, "@angular/core", "@angular/common"]) {
      assert.equal(library.resolve(peer), consumer.resolve(peer));
    }
  }
  for (const [name, file] of [
    [packageName, "dist/jsy-angular.tgz"],
    ["@24vlh/jsy-css", cssArchive],
  ]) {
    for await (const item of entries(await readFile(file), { strict: true })) {
      const path = join(cwd, "node_modules", name, item.path.slice("package/".length));
      const bytes = await readFile(path);
      assert.ok(
        bytes.equals(await item.bytes()),
        `Installed content differs from ${name}. Run pnpm adopt after reviewing changes.`,
      );
    }
  }
  for (const name of ["core", "common", "platform-browser", "router"]) {
    console.log("Installed", name, consumer(`@angular/${name}/package.json`).version);
  }
}

if (import.meta.main) {
  const filename = resolve("dist/jsy-angular.tgz");
  await run("pnpm", ["--dir", "dist/jsy-angular", "pack", "--ignore-scripts", "--out", filename]);
  const archive = await readFile(filename);
  await inspectArchive(archive);
  await verifyConsumer();
  console.log(
    "Verified",
    packageName,
    "SHA-256",
    createHash("sha256").update(archive).digest("hex"),
  );
}
