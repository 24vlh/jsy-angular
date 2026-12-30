// The library writes imports without an ending. Node needs to hear that they are TypeScript.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    const source = context.parentURL?.includes("/projects/jsy-angular/src/");
    const bare = /^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier);
    return next(source && bare ? `${specifier}.ts` : specifier, context);
  },
});
