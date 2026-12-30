// Lets a script in Node use the package that "pnpm build" just made.
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import library from "../dist/jsy-angular/package.json" with { type: "json" };

const root = pathToFileURL(`${process.cwd()}/`);
const css = "@24vlh/jsy-css/icons/core.js";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === css) return { url: new URL(".cache/core.js", root).href, shortCircuit: true };
    if (specifier === library.name || specifier.startsWith(`${library.name}/`)) {
      const entry = library.exports[`.${specifier.slice(library.name.length)}`];
      return {
        url: new URL(entry.default, new URL("dist/jsy-angular/", root)).href,
        shortCircuit: true,
      };
    }
    return next(specifier, context);
  },
});
