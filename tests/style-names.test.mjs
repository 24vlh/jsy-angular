import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import test from "node:test";
import { create } from "tar";
import { cssArchive } from "../scripts/css.mjs";
import {
  sourceFiles,
  styleNames,
  unknownNames,
  verifyStyleNames,
} from "../scripts/style-names.mjs";

const known = await styleNames(await readFile(cssArchive));
const files = await sourceFiles();
const missing = (text) => [...unknownNames(known, new Map([["part.ts", text]])).keys()];

test("JSY CSS has every style name in the library, the guide, the samples and the checks", async () => {
  assert.ok(known.size > 800 && files.size > 300);
  await verifyStyleNames(await readFile(cssArchive), files);
});

test("one name that JSY CSS takes away stops the build and is named with its file", () => {
  const library = [...files].filter(([path]) => path.startsWith("projects/jsy-angular/"));
  const used = new Set(
    library.flatMap(([, text]) =>
      Array.from(text.matchAll(/\bclass(?:=|: )"([^"]*)"/g), ([, names]) =>
        names.split(" "),
      ).flat(),
    ),
  );
  const taken = [...used].filter((name) => known.has(name));
  assert.ok(taken.length > 300);
  for (const name of taken) {
    const less = new Set(known);
    less.delete(name);
    assert.deepEqual([...unknownNames(less, files).keys()], [name]);
  }
});

test("every main button of the library is a jsyButton, so one choice of its colour reaches all", () => {
  const library = [...files].filter(([path]) => path.startsWith("projects/jsy-angular/src/"));
  const drawn = library.filter(([, text]) => /jsy-button--(?:primary|neutral)/.test(text));
  assert.deepEqual(
    drawn.map(([path]) => path),
    ["projects/jsy-angular/src/button.ts"],
  );
  const tags = library.flatMap(([, text]) =>
    Array.from(text.matchAll(/<[a-z][^<]*?\s\[?variant\]?="/g), ([tag]) => tag),
  );
  assert.ok(tags.length > 12);
  // A control such as jsy-menu-button hands its weight to a jsyButton of its own, which is in the list too.
  assert.deepEqual(
    tags.filter((tag) => !/^<jsy-|\sjsyButton\s/.test(tag)),
    [],
  );
});

test("a name is found in every form that a template has", () => {
  assert.deepEqual(missing(`host: { class: "jsy-gone" }`), ["jsy-gone"]);
  assert.deepEqual(missing(`"[class.jsy-gone--over]": "over()"`), ["jsy-gone--over"]);
  assert.deepEqual(missing(`[class]="'jsy-gone--' + tone"`), ["jsy-gone--"]);
  assert.deepEqual(missing(`[style.--jsy-gone]="1"`), ["--jsy-gone"]);
  assert.deepEqual(missing(`data-jsy-gone="live"`), ["data-jsy-gone"]);
  assert.deepEqual(missing(`page.locator(".jsy-gone")`), ["jsy-gone"]);
});

test("the names of packages and controls are no style names", () => {
  assert.deepEqual(missing(`import "@24vlh/jsy-css/icons/core.js"; // jsy-css-1.0.0.tgz`), []);
  assert.deepEqual(missing(`selector: "jsy-new-part" <jsy-new-part/>`), []);
  const both = `selector: "jsy-new-part", host: { class: "jsy-new-part" }`;
  assert.deepEqual(missing(both), ["jsy-new-part"]);
  assert.deepEqual(missing(`[class]="'jsy-status--' + tone"`), []);
});

test("a package without the styles stops the build with the names and their files", async (t) => {
  const cwd = await mkdtemp(".cache/names-");
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await writeFile(`${cwd}/all.css`, ".jsy-stack{}");
  await create({ cwd, file: `${cwd}/css.tgz`, gzip: true }, ["all.css"]);
  const button = "projects/jsy-angular/src/button.ts";
  await assert.rejects(
    verifyStyleNames(await readFile(`${cwd}/css.tgz`), new Map([[button, files.get(button)]])),
    {
      message:
        /^JSY CSS does not have these names:\n {2}jsy-button in projects\/jsy-angular\/src\/button\.ts/,
    },
  );
});
