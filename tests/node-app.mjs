// Compiles an application and prepares TestBed for it, without a browser.
import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import { registerHooks } from "node:module";
import { promisify } from "node:util";
import "./dom.mjs";

const compiled = "dist/node-tests";
const icons = "@24vlh/jsy-css/icons/";
const installed = new URL(`../projects/docs/node_modules/${icons}`, import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(icons) && specifier !== `${icons}core.js`)
      return next(new URL(specifier.slice(icons.length), installed).href, context);
    const own = context.parentURL?.includes(`/${compiled}/`) && /^\.\.?\//.test(specifier);
    return next(own && !/\.js$/.test(specifier) ? `${specifier}.js` : specifier, context);
  },
});

/** Gives back a function that loads one of the compiled files. */
export async function compile(project, name) {
  const out = `${compiled}/${name}`;
  await rm(out, { recursive: true, force: true });
  await promisify(execFile)(process.execPath, [
    "node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js",
    ...["-p", project, "--outDir", out],
  ]).catch((error) => {
    throw new Error(error.stderr || error.stdout);
  });
  return (file) => import(`../${out}/${file}`);
}

const { TestBed } = await import("@angular/core/testing");
const { BrowserTestingModule, platformBrowserTesting } = await import(
  "@angular/platform-browser/testing"
);
TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());

export { TestBed };
