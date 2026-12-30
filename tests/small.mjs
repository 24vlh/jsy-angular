// An application with one button must load one button. Every unused part has to stay out of it.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const { outputs } = JSON.parse(await readFile("dist/button/browser-stats.json", "utf8"));
const loaded = Object.values(outputs).flatMap(({ inputs }) => Object.entries(inputs));
const bytes = (part) =>
  loaded
    .filter(([name]) => name.includes(`node_modules/${part}/`))
    .reduce((sum, [, { bytesInOutput }]) => sum + bytesInOutput, 0);

const button = bytes("@24vlh/jsy-angular");
assert.ok(button > 0, "The button comes from somewhere else");
assert.ok(button < 3000, `A button brings ${button} bytes of the library`);
for (const part of ["@24vlh/jsy-css", "@angular/forms", "@angular/router", "@angular/cdk"])
  assert.equal(bytes(part), 0, `A button brings ${part}`);
console.log(`ok a button brings ${button} bytes of the library`);
