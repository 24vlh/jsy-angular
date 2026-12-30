import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { entries } from "tar";
import { stylesheets } from "../projects/docs/src/stylesheets.ts";

const library = "projects/jsy-angular/src";
const examples = "projects/docs/src/examples";

async function read(folder, kind) {
  const names = await readdir(folder, { recursive: true });
  return Promise.all(
    names.filter((name) => kind.test(name)).map((name) => readFile(`${folder}/${name}`, "utf8")),
  );
}

const styles = new Map();
let order;
for await (const item of entries(await readFile(".cache/jsy-css.tgz"), { strict: true })) {
  if (item.path === "package/package.json")
    order = Object.keys(JSON.parse(new TextDecoder().decode(await item.bytes())).exports);
  if (!item.path.endsWith(".css")) continue;
  const css = new TextDecoder().decode(await item.bytes());
  const classes = Array.from(css.matchAll(/\.(jsy-[\w-]+)/g), ([, name]) => name);
  styles.set(item.path.replace(/^package\/|\.css$/g, ""), new Set(classes));
}

const quoted = (source) => source.match(/(?<=["' ])jsy-[a-z][\w-]*(?=["' \]])/g) ?? [];
const imported = (source) =>
  Array.from(
    source.matchAll(/imports: \[([^\]]*)\]/g),
    ([, names]) => names.match(/\b[A-Z]\w+/g) ?? [],
  );

// An example can ask a service for a part, such as a question or a message, and never name it in a template.
const called = (source) =>
  Array.from(
    source.matchAll(/\binject\((Jsy\w+)\)|\.open(?:<[^(]*>)?\(([A-Z]\w+)|\bformSession\(/g),
    // A form session asks before it is left with unsaved changes.
    ([, service, opened]) => service ?? opened ?? "JsyConfirm",
  );

const sources = await read(library, /\.ts$/);
/** The code of this library class: its own decorator and body with the shared top of its file. */
function codeOf(name) {
  for (const source of sources) {
    const [top, ...classes] = source.split(/^(?=@(?:Component|Directive)\()/m);
    const own = classes.find((text) => new RegExp(`\\bclass ${name}\\b`).test(text));
    if (own) return top + own;
  }
  return null;
}
/** The code behind these imports, with the parts that it imports itself. */
function parts(names, found = new Set()) {
  for (const name of names) {
    const source = codeOf(name);
    if (!source || found.has(source)) continue;
    found.add(source);
    parts([...imported(source).flat(), ...called(source)], found);
  }
  return found;
}

// Every class counts the same, so the last file wins. An example has to look like it does with all.css.
test("every example loads its stylesheets in the order of all.css", () => {
  const place = (name) => order.indexOf(`./${name}.css`);
  for (const [example, names] of Object.entries(stylesheets)) {
    assert.ok(!names.some((name) => place(name) === -1), example);
    assert.deepEqual(
      names,
      names.toSorted((a, b) => place(a) - place(b)),
      example,
    );
  }
});

test("every example names all the stylesheets that its classes need, and no others", async () => {
  const known = styles.get("all");
  for (const [example, names] of Object.entries(stylesheets)) {
    const own = await read(`${examples}/${example}`, /\.(?:ts|html)$/);
    const used = [
      ...own,
      ...parts([...own.flatMap(imported).flat(), ...own.flatMap(called)]),
    ].flatMap(quoted);
    const needed = new Set(used.filter((name) => known.has(name)));
    const sheets = names.map((name) => [name, styles.get(name) ?? assert.fail(`No ${name}.css`)]);
    const present = [styles.get("foundation"), ...sheets.map(([, classes]) => classes)];
    const missing = [...needed].filter((name) => !present.some((classes) => classes.has(name)));
    assert.deepEqual(missing, [], `Missing stylesheet for ${example}`);
    const spare = sheets.filter(
      ([, classes]) => !needed.values().some((name) => classes.has(name)),
    );
    assert.deepEqual(
      spare.map(([name]) => name),
      [],
      `Unused stylesheet for ${example}`,
    );
  }
});

test("JSY CSS draws a sign for every tone of a state", async () => {
  const source = await readFile(`${library}/operations/status.ts`, "utf8");
  const [, type] = source.match(/type JsyStatusTone =([^;]+);/);
  const tones = Array.from(type.matchAll(/"([\w-]+)"/g), ([, tone]) => tone);
  assert.ok(tones.includes("asked") && tones.length >= 7);
  const known = styles.get("all");
  const missing = tones.flatMap((tone) =>
    ["jsy-status", "jsy-step"].map((part) => `${part}--${tone}`).filter((name) => !known.has(name)),
  );
  assert.deepEqual(missing, []);
});
