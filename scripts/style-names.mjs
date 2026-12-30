import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { entries } from "tar";

const name = /(?<![\w/@-])(?:--|data-)?jsy-[a-z][\w-]*/g;
const packages = /^jsy-(?:css|angular)(?![a-z])/;

// Names of this library that no style has to know.
const own = new Set([
  "data-jsy-head", // marks what JsyHead wrote into the head of the page
  "data-jsy-image", // finds the picture that the viewer opened
  "data-jsy-playback-group", // finds the films of one group
  "jsy-answer-flip", // the id of an animation
  "jsy-display", // the key of the stored display settings
]);

/** Every class, setting and state that a package of JSY CSS knows. */
export async function styleNames(archive) {
  const known = new Set();
  for await (const item of entries(archive, { strict: true })) {
    if (!item.path.endsWith(".css")) continue;
    const css = new TextDecoder().decode(await item.bytes());
    for (const [found] of css.matchAll(/(?:\.|--|data-)jsy-[\w-]+/g))
      known.add(found.replace(".", ""));
  }
  return known;
}

/**
 * The source of the library, the guide and the sample applications, as path and text. The checks for
 * a browser are part of it, because an old name there would only show in the browser.
 */
export async function sourceFiles() {
  const projects = (await readdir("projects")).map((name) => join("projects", name, "src"));
  const files = new Map();
  for (const folder of [...projects, "tests/guide", "tests/parts"])
    for (const path of await readdir(folder, { recursive: true }))
      if (/\.(?:ts|html|mjs)$/.test(path))
        files.set(join(folder, path), await readFile(join(folder, path), "utf8"));
  return files;
}

/** Names in the source that JSY CSS does not have, with the files that use them. */
export function unknownNames(known, files) {
  const controls = new Set();
  for (const text of files.values())
    for (const [, selector] of text.matchAll(/selector:\s*["'`]([^"'`]+)["'`]/g))
      for (const [found] of selector.matchAll(name)) controls.add(found);
  const all = [...known];
  // A name can be put together, such as "jsy-status--" + tone.
  const fits = (word) =>
    /(?:--|__)$/.test(word) ? all.some((entry) => entry.startsWith(word)) : known.has(word);
  const missing = new Map();
  for (const [path, text] of files) {
    // A control can have the name of a class, such as jsy-tabs. As a class it still needs its style.
    const classes = new Set(
      [...text.matchAll(/\bclass(?:=|: )"([^"]*)"|(\.jsy-[\w-]+)/g)].flatMap((found) =>
        Array.from((found[1] ?? found[2]).matchAll(name), ([word]) => word),
      ),
    );
    for (const [word] of text.matchAll(name))
      if (
        !fits(word) &&
        !packages.test(word) &&
        !own.has(word) &&
        (classes.has(word) || !controls.has(word))
      )
        missing.set(word, new Set(missing.get(word)).add(path));
  }
  return missing;
}

/** Stops when a control or a page uses a name that this JSY CSS does not have. */
export async function verifyStyleNames(archive, files) {
  const missing = unknownNames(await styleNames(archive), files ?? (await sourceFiles()));
  if (missing.size)
    throw new Error(
      `JSY CSS does not have these names:\n${[...missing]
        .map(([word, [first, ...more]]) =>
          [`  ${word} in ${first}`, more.length && `${more.length} more`]
            .filter(Boolean)
            .join(" and "),
        )
        .join("\n")}`,
    );
}
