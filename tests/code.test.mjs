import assert from "node:assert/strict";
import test from "node:test";
import { codeWords } from "../projects/jsy-angular/src/code-words.ts";
import {
  chooseFile,
  codePieces,
  codeTabs,
  fileLanguage,
  fileProblem,
  highlight,
  tokenLines,
} from "../projects/jsy-angular/src/developer/code-state.ts";

const first = { id: "data", name: "types.ts", source: "type Unit = string;" };
const second = { id: "view", name: "view.html", label: "Template", source: "<span>2 m</span>" };
const looks = (source, language) =>
  highlight(source, language)
    .filter(({ look }) => look)
    .map(({ look, text }) => `${look}: ${text}`);

test("a tab can have a shorter name than its file, but needs its own ID", () => {
  assert.deepEqual(codeTabs([first, second]), [
    { id: "data", label: "types.ts" },
    { id: "view", label: "Template" },
  ]);
  assert.equal(fileProblem([first, second]), null);
  for (const id of ["", "has spaces", "new\nline", "data"])
    assert.match(fileProblem([first, { ...second, id }]), /own ID/);
});

test("a file keeps its place by ID, otherwise the first one opens", () => {
  const update = { ...second, source: "" };
  assert.equal(chooseFile([first, update], second.id), update);
  assert.equal(chooseFile([second, first], null), second);
  assert.equal(chooseFile([first], second.id), first);
  assert.equal(chooseFile([], first.id), undefined);
});

test("the ending of a file name chooses the language", () => {
  const names = [
    "a.ts",
    "b.component.html",
    "c.MJS",
    "d.css",
    "e.json",
    "setup.sh",
    "notes.txt",
    "Makefile",
  ];
  assert.deepEqual(
    names.map((name) => fileLanguage({ name })),
    ["ts", "html", "ts", "css", "json", "shell", "text", "text"],
  );
  assert.equal(fileLanguage({ name: "Makefile", language: "shell" }), "shell");
});

test("plain text has no colours, and an address is no comment", () => {
  const command = "curl https://example.com # don't wait, it's quick";
  assert.deepEqual(looks(command, "text"), []);
  assert.deepEqual(looks(command, "shell"), ["comment: # don't wait, it's quick"]);
  assert.deepEqual(looks('const url = "https://example.com"; // later', "ts"), [
    "keyword: const",
    'literal: "https://example.com"',
    "comment: // later",
  ]);
  assert.deepEqual(looks("<p class='a'>It's 8 o'clock</p>", "html"), [
    "keyword: <p",
    "literal: 'a'",
    "keyword: >",
    "keyword: </p",
    "keyword: >",
  ]);
  // A browser ends a comment with either of these.
  for (const end of ["-->", "--!>"])
    assert.deepEqual(looks(`<!-- <b> ${end}<i>`, "html"), [
      `comment: <!-- <b> ${end}`,
      "keyword: <i",
      "keyword: >",
    ]);
  assert.deepEqual(looks('{ "on": true }', "json"), ['literal: "on"', "keyword: true"]);
});

test("the template inside a component has the colours of HTML", () => {
  const source = 'const a = { template: `<b id="x">One</b>` };';
  assert.ok(looks(source, "ts").includes("keyword: <b"));
  assert.deepEqual(looks("const a = `one\ntwo`;", "ts"), ["keyword: const", "literal: `one\ntwo`"]);
});

test("colours keep every character, blank line and line end", () => {
  const source =
    '\tconst label = "Quay – 8 °C"; // text\r\n\n/* two\nlines */<script>1 < 2</script>  \n';
  for (const language of ["text", "ts", "html", "css", "json", "shell"]) {
    const tokens = highlight(source, language);
    assert.equal(tokens.map(({ text }) => text).join(""), source, language);
    const lines = tokenLines(tokens);
    // The line end after the last line begins no other one.
    const shown = lines.map((line) => line.map(({ text }) => text).join("")).join("\n");
    assert.equal(`${shown}\n`, source);
    assert.deepEqual(lines[1], []);
  }
  assert.deepEqual(tokenLines(highlight("", "ts")), [[]]);
  assert.equal(tokenLines(highlight("a\nb\n", "ts")).length, 2);
  assert.equal(tokenLines(highlight("a\n\n", "ts")).length, 2);
  assert.deepEqual(tokenLines(highlight("/* a\nb */", "ts"))[1], [
    { text: "b */", look: "comment" },
  ]);
});

const whole = (text) =>
  codeWords(text).flatMap((word) => (word.whole ? [word.parts.join("")] : []));

test("a word with a hyphen or a question mark stays in one piece", () => {
  assert.deepEqual(whole("gauge read --station harbour  --from 1961-11-01"), [
    "--station",
    "--from",
    "1961-11-01",
  ]);
  assert.deepEqual(whole("open https://example.com/list?page=2 now"), [
    "https://example.com/list?page=2",
  ]);
  // Nothing follows the sign, so a break after it does no harm.
  assert.deepEqual(whole("really? well - done-\n"), []);
  for (const text of ["", " ", "\n--a\n\n --b", "one-two"])
    assert.equal(
      codeWords(text)
        .flatMap((word) => word.parts)
        .join(""),
      text,
    );
});

test("an address ends a line between its parts and never inside its port", () => {
  const parts = (text) => codeWords(text).flatMap((word) => (word.whole ? [word.parts] : []));
  assert.deepEqual(parts("open http://192.0.2.10:21114/service/2026?tab=2&at=3#end now"), [
    ["http://", "192", ".0", ".2", ".10", ":21114/", "service/", "2026", "?tab=2", "&at=3", "#end"],
  ]);
  assert.deepEqual(parts("relay.harbour.example:21117"), [
    ["relay", ".harbour", ".example", ":21117"],
  ]);
  assert.deepEqual(parts("[2001:db8::7]:21114"), [["[2001:db8:", ":7]", ":21114"]]);
  // Neither a word with a colon nor a price per piece is an address.
  assert.deepEqual(parts('order:first a/b {"port":8080}'), []);
  // Every other word stays as it is.
  assert.deepEqual(parts("--from=a.b"), [["--from=a.b"]]);
});

test("a line without spaces takes no longer than its length", () => {
  const start = performance.now();
  assert.equal(codeWords("a".repeat(400_000)).length, 1);
  assert.equal(codeWords(`https://${"a.".repeat(200_000)}`).length, 1);
  assert.ok(performance.now() - start < 500);
});

test("a word keeps its colours and the text stays complete", () => {
  const source = 'gauge name --recorder="North quay" # new-one\n';
  const pieces = codePieces(highlight(source, "shell"));
  const [option] = pieces.filter((piece) => piece.whole);
  assert.deepEqual(option.parts, [
    [
      { text: "--recorder=", look: null },
      { text: '"North', look: "literal" },
    ],
  ]);
  const text = pieces.flatMap(({ parts }) => parts.flat().map((token) => token.text)).join("");
  assert.equal(text, source);
});
