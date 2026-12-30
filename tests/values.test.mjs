import assert from "node:assert/strict";
import test from "node:test";
import { JSY_DISPLAY_OPTIONS } from "../projects/jsy-angular/src/display-options.ts";
import values from "../values.json" with { type: "json" };

// values.json is this library's own copy of the shared JSY look. JSY CSS draws the values.
test("The display settings offer the shared appearances, colours and densities", () => {
  const same = (options, names) => assert.deepEqual([...options].sort(), names.sort());
  same(JSY_DISPLAY_OPTIONS.appearance, [...Object.keys(values.colour), "system"]);
  // "default" says in words where each density is used.
  const { default: _use, ...densities } = values.density;
  same(JSY_DISPLAY_OPTIONS.density, Object.keys(densities));
  // An application can also bring a pair of its own.
  assert.deepEqual(JSY_DISPLAY_OPTIONS.theme, [...Object.keys(values.accent), "custom"]);
});
