import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { entries } from "tar";
import library from "../projects/jsy-angular/package.json" with { type: "json" };
import { cssArchive, cssVersion, verifyCss } from "./css.mjs";
import { assertPublicFile } from "./privacy.mjs";
import { verifyStyleNames } from "./style-names.mjs";

const run = promisify(execFile);
const packageName = "@24vlh/jsy-angular";
// Largest size of each entry with the modules it shares, in KB before compression.
const entryLimits = {
  ".": 190,
  "./calendar": 105,
  "./charts": 80,
  "./consent": 39,
  "./content": 103,
  "./data": 180,
  "./described": 135,
  "./developer": 68,
  "./editor": 179,
  "./find": 143,
  "./forms": 281,
  "./frame": 69,
  "./media": 213,
  "./operations": 340,
  "./people": 220,
  "./sign-in": 154,
  "./site": 53,
  "./testing": 48,
};
const entryPoints = Object.fromEntries(
  Object.keys(entryLimits).map((entry) => [
    entry,
    `24vlh-jsy-angular${entry.slice(1).replace("/", "-")}`,
  ]),
);
const expected = [
  "package.json",
  "README.md",
  "LICENSE",
  ...Object.values(entryPoints).flatMap((name) => [
    `fesm2022/${name}.mjs`,
    `types/${name}.d.ts`,
    `fesm2022/${name}.mjs.map`,
  ]),
];

function checkManifest(pkg) {
  assert.equal(pkg.name, packageName);
  assert.equal(pkg.license, "MIT");
  assert.equal(pkg.private, true, "Keep registry publishing disabled for GitHub archives");
  assert.match(
    pkg.version.replace(library.version, ""),
    /^(?:-rc\.\d+\.build\.\d+)?$/,
    "Unexpected version",
  );
  assert.ok(pkg.description && pkg.repository.url.endsWith("/24vlh/jsy-angular.git"));
  assert.ok(
    !pkg.scripts &&
      !pkg.devDependencies &&
      !pkg.dependencies &&
      !pkg.optionalDependencies &&
      !pkg.bundledDependencies,
    "Unexpected package dependencies or scripts",
  );
  assert.deepEqual(pkg.peerDependencies, {
    "@angular/cdk": "^22.3.5",
    "@angular/common": "^22.3.3",
    "@angular/core": "^22.3.3",
    "@angular/router": "^22.3.3",
    "@24vlh/jsy-css": cssVersion,
  });
  assert.deepEqual(pkg.peerDependenciesMeta, {
    "@angular/cdk": { optional: true },
    "@angular/router": { optional: true },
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

const packed =
  /^(?:package\.json|README\.md|LICENSE|fesm2022\/[\w-]+\.mjs(?:\.map)?|types\/[\w-]+\.d\.ts)$/;

const relatives = (text) =>
  Array.from(text.matchAll(/(?:from|import) "\.\/([^"]+)"/g), (match) => match[1]);

async function checkSourceMap(text) {
  const map = JSON.parse(text);
  assert.equal(map.sourcesContent?.length, map.sources.length, "Missing source map content");
  for (const [index, source] of map.sources.entries()) {
    const path = /^(?:\.\.\/)+(projects\/jsy-angular\/src\/[\w/-]+\.ts)$/.exec(source)?.[1];
    assert.ok(path, "Unexpected source map path");
    // Avoid printing embedded source in a failing CI log.
    assert.ok(
      map.sourcesContent[index] === (await readFile(path, "utf8")),
      "Source map differs from the library source",
    );
  }
}

// Every module and declaration that an entry reaches, with itself.
function reach(files, folder, name) {
  const found = new Set();
  const visit = (file) => {
    const path = `${folder}/${file}`;
    if (found.has(path)) return;
    assert.ok(files.has(path), `Missing shared file ${path}`);
    found.add(path);
    for (const next of relatives(files.get(path)))
      visit(folder === "types" ? next.replace(/\.js$/, ".d.ts") : next);
  };
  visit(name);
  return found;
}

export async function inspectArchive(archive) {
  const files = new Map();
  for await (const item of entries(archive, { strict: true })) {
    const path = item.path.replace(/^package\//, "");
    if (item.type !== "File" || files.has(path) || !packed.test(path))
      throw new Error("Unexpected archive entry");
    if (item.uname || item.gname) throw new Error("Archive includes ownership metadata");
    const content = await item.bytes();
    assertPublicFile(item.path, content);
    files.set(path, new TextDecoder().decode(content));
  }
  for (const name of expected) assert.ok(files.has(name), `Missing archive entry ${name}`);
  checkManifest(JSON.parse(files.get("package.json")));

  const reached = new Set(["package.json", "README.md", "LICENSE"]);
  const grown = [];
  for (const [entry, name] of Object.entries(entryPoints)) {
    const modules = reach(files, "fesm2022", `${name}.mjs`);
    const size = [...modules].reduce((sum, path) => sum + files.get(path).length, 0) / 1000;
    console.log("Entry", entry, `${Math.round(size)} KB`);
    if (size > entryLimits[entry]) grown.push(`${entry} grew to ${size.toFixed(1)} KB`);
    const text = [...modules].map((path) => files.get(path)).join("\n");
    // An application without a router must be able to use everything else.
    if (entry !== "./site") assert.doesNotMatch(text, /from "@angular\/router"/);
    // Only tests need the CDK. It must never reach an application.
    if (entry !== "./testing") assert.doesNotMatch(text, /["']@angular\/cdk/);
    assert.doesNotMatch(text, /from "@angular\/(?:forms|platform)/);
    for (const path of modules) reached.add(path).add(`${path}.map`);
    for (const path of reach(files, "types", `${name}.d.ts`)) {
      if (entry !== "./testing") assert.doesNotMatch(files.get(path), /["']@angular\/cdk/);
      reached.add(path);
    }
  }
  for (const [path, text] of files) {
    assert.ok(reached.has(path), `Unexpected archive entry ${path}`);
    if (path.endsWith(".map")) await checkSourceMap(text);
  }
  // All of them at once, so that one look shows what a shared piece did to every entry.
  assert.ok(grown.length === 0, grown.join(", "));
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
    const consumers = {
      "--docs": "docs",
      "--pilot": "disk-pilot",
      "--panel": "panel-pilot",
      "--starter": "starter",
    };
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
  if (cwd === resolve("projects/docs")) angular.push("router", "forms");
  if (cwd === resolve("projects/starter")) angular.push("router", "forms", "cdk");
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

// The packed start page links to the repository, because the other documents stay there. The tag names
// the candidate and not the build.
async function addDocuments(build) {
  await copyFile("LICENSE", "dist/jsy-angular/LICENSE");
  const readme = await readFile("README.md", "utf8");
  const candidate = build.replace(/\.build\.\d+$/, "");
  const tag = `v${library.version}${candidate ? `-${candidate}` : ""}`;
  const source = "https://github.com/24vlh/jsy-angular";
  await writeFile(
    "dist/jsy-angular/README.md",
    readme
      .replaceAll(/\]\((?!https?:|#)([^)]+)\)/g, `](${source}/blob/${tag}/$1)`)
      .replaceAll(/(src|srcset)="(?!https?:)([^"]+)"/g, `$1="${source}/raw/${tag}/$2"`),
  );
}

/**
 * Every build before the release has its own number, such as rc.1.build.7, so nobody takes one for another. JSY_BUILD
 * gives a new one. Without it the package gets the number that the lock file of an application names, so the same source
 * becomes the same package on every computer. "pnpm adopt" never takes that one, because a changed package would then
 * look like the tested one.
 */
export function buildNumber(own, adopt, lock) {
  if (own || adopt) return own ?? "";
  const [, version] =
    /'@24vlh\/jsy-angular@file:[^']+':\n(?: {4}.+\n)*? {4}version: (\S+)/.exec(lock) ?? [];
  if (!version) throw new Error("The lock file of the starter names no version of the package");
  return version.replace(/^\d+\.\d+\.\d+-?/, "");
}

async function numberBuild(build) {
  const file = "dist/jsy-angular/package.json";
  const pkg = JSON.parse(await readFile(file, "utf8"));
  pkg.version = library.version + (build ? `-${build}` : "");
  await writeFile(file, `${JSON.stringify(pkg, null, 2)}\n`);
}

if (import.meta.main) {
  const filename = resolve("dist/jsy-angular.tgz");
  await verifyStyleNames(await readFile(cssArchive));
  const build = buildNumber(
    process.env.JSY_BUILD,
    process.argv.includes("--adopt"),
    await readFile("projects/starter/pnpm-lock.yaml", "utf8"),
  );
  await numberBuild(build);
  await addDocuments(build);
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
