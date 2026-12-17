import assert from "node:assert/strict";
import test from "node:test";
import {
  chooseFile,
  codeTabs,
  highlight,
} from "../projects/jsy-angular/src/operations/code-state.ts";

const first = { id: "data", name: "types.ts", source: "type Unit = string;", revision: "1" };
const second = {
  id: "view",
  name: "view.html",
  label: "Template",
  source: "<span>2 m</span>",
  revision: "1",
};

test("tab titles can differ from filenames, but tab IDs must be unique tokens", () => {
  assert.deepEqual(codeTabs([first, second]), [
    { id: "data", label: "types.ts" },
    { id: "view", label: "Template" },
  ]);
  for (const id of ["", "has spaces", "new\nline", "data"]) {
    assert.throws(() => codeTabs([first, { ...second, id }]), /unique file IDs/);
  }
});

test("retain a file by ID on replacement or fall back to the first available source", () => {
  const update = { ...second, revision: "2", source: "" };
  assert.equal(chooseFile([first, update], second.id), update);
  assert.equal(chooseFile([second, first], null), second);
  assert.equal(chooseFile([first], second.id), first);
  assert.equal(chooseFile([], first.id), undefined);
});

test("syntax tokens preserve markup, blank lines, Unicode and original whitespace", () => {
  const source = '\tconst label = "Quay – 8 °C"; // text\r\n\n<script>1 < 2</script>  \n';
  const lines = source.split("\n").map(highlight);
  assert.deepEqual(lines[1], []);
  assert.equal(lines.map((line) => line.map((part) => part.text).join("")).join("\n"), source);
});
