// Runs the test that comes with the starter application, as "ng test" does in a copy of it.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { afterEach, beforeEach, describe } from "node:test";
import { compile, TestBed } from "./node-app.mjs";

const { jsyPreferencesScript } = await import("@24vlh/jsy-angular");
test("index.html applies the stored display settings with the script of the library", async () => {
  const page = await readFile("projects/starter/src/index.html", "utf8");
  assert.ok(page.includes(`<script>${jsyPreferencesScript("starter-display")}</script>`));
});

// The two words of Vitest that the test uses.
const expect = (actual) => ({
  toBe: (expected) => assert.equal(actual, expected),
  toEqual: (expected) => assert.deepEqual(actual, expected),
});
Object.assign(globalThis, { beforeEach, describe, expect, it: test });
afterEach(() => TestBed.resetTestingModule());
const load = await compile("tests/starter/tsconfig.json", "starter");
await load("projects/starter/src/app/visits.spec.js");
