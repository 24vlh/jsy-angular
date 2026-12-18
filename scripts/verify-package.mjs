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
  "./content": "24vlh-jsy-angular-content",
  "./forms": "24vlh-jsy-angular-forms",
  "./media": "24vlh-jsy-angular-media",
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
  assert.equal(pkg.private, true, "Keep registry publishing disabled for GitHub archives");
  assert.equal(pkg.version, "1.0.0-rc.4");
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
    "@24vlh/jsy-css": "1.0.0-rc.4",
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
  // Match each generated module and its map to every entry that uses it.
  const consumers = {
    button: [".", "./content", "./forms", "./media", "./operations"],
    icon: [".", "./content", "./media", "./operations"],
    field: ["./content", "./forms", "./operations"],
    dialog: [".", "./media", "./operations"],
    tabs: [".", "./operations"],
  };
  const shared = new Map();
  const imports = new Map();
  const typeImports = new Map();
  const declarations = new Map();
  const typeConsumers = {
    dialog: [".", "./media"],
    icon: [".", "./content", "./media", "./operations"],
  };
  for await (const item of entries(archive, { strict: true })) {
    const chunk =
      /^package\/fesm2022\/((button|dialog|field|icon|tabs)-[\w-]{8}\.mjs)(\.map)?$/.exec(
        item.path,
      );
    if (chunk && !shared.has(chunk[2])) {
      missing.add(`package/fesm2022/${chunk[1]}`);
      missing.add(`package/fesm2022/${chunk[1]}.map`);
      shared.set(chunk[2], chunk[1]);
    }
    const declaration = /^package\/types\/((dialog|icon)-[\w-]{8})\.d\.ts$/.exec(item.path);
    if (declaration && !declarations.has(declaration[2])) {
      declarations.set(declaration[2], declaration[1]);
      missing.add(item.path);
    }
    if (item.type !== "File" || !missing.delete(item.path))
      throw new Error("Unexpected archive entry");
    if (item.uname || item.gname) throw new Error("Archive includes ownership metadata");
    const content = await item.bytes();
    assertPublicFile(item.path, content);
    if (item.path.endsWith(".mjs") && !chunk) {
      const paths = new TextDecoder().decode(content).matchAll(/from "\.\/([^"]+)"/g);
      imports.set(item.path, Array.from(paths, (match) => match[1]).sort());
    }
    if (item.path.endsWith(".d.ts")) {
      const paths = new TextDecoder().decode(content).matchAll(/from "\.\/([^"]+)"/g);
      typeImports.set(
        item.path,
        Array.from(paths, (match) => match[1]),
      );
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
  for (const key of Object.keys(typeConsumers)) {
    const name = declarations.get(key);
    assert.ok(name, `Missing shared ${key} declarations`);
    assert.deepEqual(typeImports.get(`package/types/${name}.d.ts`), []);
  }
  for (const [entry, name] of Object.entries(entryPoints)) {
    assert.deepEqual(
      typeImports.get(`package/types/${name}.d.ts`)?.sort(),
      Object.keys(typeConsumers)
        .filter((key) => typeConsumers[key].includes(entry))
        .map((key) => `${declarations.get(key)}.js`)
        .sort(),
      `Shared declaration mismatch in ${name}`,
    );
    const required = Object.keys(consumers).filter((key) => consumers[key].includes(entry));
    const files = required.map((key) => shared.get(key)).sort();
    assert.deepEqual(
      imports.get(`package/fesm2022/${name}.mjs`),
      files,
      `Shared module mismatch in ${name}`,
    );
  }
}

async function verifyConsumer(cwd, adopt) {
  // Refresh only on explicit adoption. CI installs the reviewed pair offline.
  const flags = [
    "--ignore-scripts",
    "--strict-peer-dependencies",
    "--config.auto-install-peers=false",
  ];
  const lock = join(cwd, "pnpm-lock.yaml");

  // The tools installation cached the tarballs. Check registry policy metadata
  // for the consumer lock without unlinking packages used by a running preview.
  if (adopt) await rm(lock);
  await run(
    "pnpm",
    ["install", ...flags, "--lockfile-only", adopt ? "--no-frozen-lockfile" : "--frozen-lockfile"],
    { cwd },
  );
  await run("pnpm", ["install", ...flags, "--offline", "--frozen-lockfile"], { cwd });
  await checkInstallation(cwd);
}

async function verifyConsumers() {
  console.log("CSS peer SHA-256", await verifyCss());
  const adopt = process.argv.includes("--adopt");
  const backups = new Map();
  try {
    const consumers = { "--docs": "docs", "--pilot": "disk-pilot", "--panel": "panel-pilot" };
    const flag = Object.keys(consumers).find((key) => process.argv.includes(key));
    const projects = flag ? [consumers[flag]] : Object.values(consumers);
    for (const project of projects) {
      const cwd = resolve("projects", project);
      const lock = join(cwd, "pnpm-lock.yaml");
      if (adopt) backups.set(lock, await readFile(lock));
      console.log("Verifying consumer", project);
      await verifyConsumer(cwd, adopt);
    }
  } catch (error) {
    for (const [lock, bytes] of backups) await writeFile(lock, bytes);
    throw error;
  }
}

async function checkInstallation(cwd) {
  const consumer = createRequire(join(cwd, "package.json"));
  const entriesToCheck = Object.keys(entryPoints).map((entry) => packageName + entry.slice(1));
  const css = "@24vlh/jsy-css/foundation.css";
  const angular = ["core", "common", "platform-browser"];
  if (cwd === resolve("projects/docs")) angular.push("router");
  for (const id of [...entriesToCheck, css, ...angular.map((name) => `@angular/${name}`)]) {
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
  for (const name of angular) {
    console.log("Installed", name, consumer(`@angular/${name}/package.json`).version);
  }
}

if (import.meta.main) {
  const filename = resolve("dist/jsy-angular.tgz");
  await run("pnpm", ["--dir", "dist/jsy-angular", "pack", "--ignore-scripts", "--out", filename]);
  const archive = await readFile(filename);
  await inspectArchive(archive);
  await verifyConsumers();
  console.log(
    "Verified",
    packageName,
    "SHA-256",
    createHash("sha256").update(archive).digest("hex"),
  );
}
