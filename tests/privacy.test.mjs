import assert from "node:assert/strict";
import test from "node:test";
import { assertPublicFile } from "../scripts/privacy.mjs";

test("ordinary files, package scopes and relative links are allowed", () => {
  assertPublicFile("docs/demo.md", Buffer.from("@example/package ./images/banner"));
});
test("private files and unreviewed artwork are rejected even when nested", () => {
  for (const name of [
    "docs/.tmp/a",
    "a/.codex-work/note",
    "private/draft",
    "app/.env.local",
    "logo.svg",
  ]) {
    assert.throws(() => assertPublicFile(name, Buffer.from("data")), /Restricted|Unreviewed/);
  }
  assert.throws(() => assertPublicFile("sample.txt", Buffer.from([0, 1, 2])), /binary/);
});
test("sensitive content is rejected without echoing it", () => {
  for (const input of [
    ["", "home", "example", "demo"].join("/"),
    ["C:", "Users", "example"].join("\\"),
    ["test", "example.invalid"].join("@"),
    `ghp_${"x".repeat(36)}`,
    ["-----BEGIN", "PRIVATE KEY-----"].join(" "),
  ]) {
    assert.throws(
      () => assertPublicFile("guide.md", Buffer.from(input)),
      (error) => /path|address|credential/.test(error.message) && !error.message.includes(input),
    );
  }
});
