import assert from "node:assert/strict";
import { test } from "node:test";
import { readPieces, safeAddress } from "../projects/jsy-angular/src/editor/markdown-line.ts";
import {
  largestHeading,
  markdownReader,
} from "../projects/jsy-angular/src/editor/markdown-state.ts";
import {
  cleanPaste,
  continueLine,
  countWords,
  markLines,
  markWords,
  minutesToRead,
  pasteChange,
  placeAddress,
  readAddress,
  typedAddress,
} from "../projects/jsy-angular/src/editor/writing-state.ts";

/** The chosen words stand between ‹ and ›, a caret is |. */
function read(marked) {
  if (marked.includes("|")) {
    const at = marked.indexOf("|");
    return [marked.slice(0, at) + marked.slice(at + 1), at, at];
  }
  const start = marked.indexOf("‹");
  const end = marked.indexOf("›") - 1;
  return [marked.replace(/[‹›]/g, ""), start, end];
}
function show(text, { from, to, words, start, end }) {
  const all = text.slice(0, from) + words + text.slice(to);
  if (start === end) return `${all.slice(0, start)}|${all.slice(start)}`;
  return `${all.slice(0, start)}‹${all.slice(start, end)}›${all.slice(end)}`;
}
const apply = (rule, marked, ...rest) => {
  const [text, start, end] = read(marked);
  return show(text, rule(text, start, end, ...rest));
};
const enter = (marked) => {
  const [text, at] = read(marked);
  const change = continueLine(text, at);
  return change && show(text, change);
};

/** The finished page as a short text, so a whole case stands in one line. */
const line = (pieces) =>
  pieces
    .map((piece) => {
      if (piece.kind === "text") return piece.text;
      if (piece.kind === "code") return `<code>${piece.text}</code>`;
      if (piece.kind === "break") return "<br>";
      if (piece.kind === "picture") return `<img ${piece.address} "${piece.words}">`;
      const tag = { strong: "b", emphasis: "i", link: `a ${piece.address}` }[piece.kind];
      return `<${tag}>${line(piece.content)}</${tag[0]}>`;
    })
    .join("");
const page = (blocks) =>
  blocks
    .map((block) => {
      if (block.kind === "paragraph") return `<p>${line(block.content)}</p>`;
      if (block.kind === "heading")
        return `<h${block.depth}>${line(block.content)}</h${block.depth}>`;
      if (block.kind === "code") return `<pre>${block.text}</pre>`;
      if (block.kind === "quote") return `<quote>${page(block.blocks)}</quote>`;
      if (block.kind === "rule") return "<hr>";
      const name = block.start === null ? "ul" : `ol ${block.start}`;
      const entries = block.entries.map((entry) => `<li>${page(entry)}</li>`).join("");
      return `<${name}${block.loose ? " loose" : ""}>${entries}</${name}>`;
    })
    .join("");
const markdown = (text) => page(markdownReader()(text));
const words = (text) => line(readPieces(text));

test("bold, italic and code go on and off", () => {
  assert.equal(apply(markWords, "High ‹water› at noon", "bold"), "High **‹water›** at noon");
  assert.equal(apply(markWords, "High **‹water›** at noon", "bold"), "High ‹water› at noon");
  assert.equal(apply(markWords, "High ‹**water**› at noon", "bold"), "High ‹water› at noon");
  assert.equal(apply(markWords, "High ‹water › at noon", "italic"), "High _‹water›_  at noon");
  assert.equal(apply(markWords, "High **‹water›**", "italic"), "High **_‹water›_**");
  assert.equal(apply(markWords, "light‹house›", "italic"), "light*‹house›*");
  assert.equal(apply(markWords, "Run | now", "code"), "Run `|` now");
  assert.equal(apply(markWords, "Run `|` now", "code"), "Run | now");
});

test("bold on several lines leaves the signs of the list outside", () => {
  const bold = "- **First**\n\n> **Second**";
  assert.equal(apply(markWords, "- Fir‹st\n\n> Sec›ond", "bold"), `‹${bold}›`);
  assert.equal(apply(markWords, `‹${bold}›`, "bold"), "‹- First\n\n> Second›");
});

test("code on several lines becomes a block and goes back", () => {
  assert.equal(apply(markWords, "‹ls\npwd›", "code"), "```\n‹ls\npwd›\n```");
  assert.equal(apply(markWords, "```\n‹ls\npwd›\n```", "code"), "‹ls\npwd›");
});

test("a heading, a list and a quote belong to whole lines", () => {
  assert.equal(apply(markLines, "Before you |start", "heading"), "## Before you |start");
  assert.equal(apply(markLines, "### Before |you", "heading"), "Before |you");
  assert.equal(apply(markLines, "|", "bullets"), "- |");
  assert.equal(apply(markLines, "‹One\n\nTwo›", "numbers"), "‹1. One\n\n2. Two›");
  assert.equal(apply(markLines, "‹1. One\n2. Two›", "bullets"), "‹- One\n- Two›");
  assert.equal(apply(markLines, "‹- One\n- Two›", "bullets"), "‹One\nTwo›");
  assert.equal(apply(markLines, "‹One\n›Two", "bullets"), "- ‹One\n›Two");
  assert.equal(apply(markLines, "- On|e", "quote"), "> - On|e");
  assert.equal(apply(markLines, "> - On|e", "quote"), "- On|e");
  assert.equal(apply(markLines, "> On|e", "numbers"), "> 1. On|e");
  assert.equal(apply(markLines, "2027 was |wet", "bullets"), "- 2027 was |wet");
});

test("Enter goes on with a list and ends it on an empty line", () => {
  assert.equal(enter("- Rope|"), "- Rope\n- |");
  assert.equal(enter("9. Ro|pe"), "9. Ro\n10. |pe");
  assert.equal(enter("  - Rope|"), "  - Rope\n  - |");
  assert.equal(enter("> - Rope|"), "> - Rope\n> - |");
  assert.equal(enter("- Rope\n- |"), "- Rope\n|");
  assert.equal(enter("> - |"), "> |");
  assert.equal(enter("> |"), "|");
  assert.equal(enter("- |Rope"), "- \n- |Rope");
  assert.equal(enter("|- Rope"), null);
  assert.equal(enter("## Rope|"), null);
  assert.equal(enter("Rope|"), null);
});

test("an address becomes a link that every reader of Markdown understands", () => {
  const place = (from, to, target) => show("See the map.", placeAddress(from, to, target));
  assert.equal(
    place(8, 11, { words: " map [new] ", address: "https://example.com/a (b)" }),
    "See the [map \\[new\\]](https://example.com/a%20%28b%29)|.",
  );
  assert.equal(
    place(0, 12, { words: "A map", address: "./map.svg", picture: true }),
    "![A map](./map.svg)|",
  );
  assert.equal(readAddress(" www.example.com "), "https://www.example.com");
  for (const good of ["https://example.com", "/tides", "./tides", "../tides", "#north", "tel:112"])
    assert.equal(readAddress(good), good);
  const wrong = ["", "tides", "https://", "javascript:alert(1)", "data:text/html,x", "https://a b"];
  for (const one of wrong) assert.equal(readAddress(one), null, one);
  assert.equal(readAddress("tel:112", true), null);
});

test("a typed address may name a file with spaces, and a chosen heading is none", () => {
  assert.equal(
    typedAddress(" www.example.com/high tide.pdf "),
    "https://www.example.com/high%20tide.pdf",
  );
  assert.equal(typedAddress("/tides/two weeks"), "/tides/two%20weeks");
  for (const wrong of ["", "high tide", "https://a b", "https://a b/c", "java script:alert(1)"])
    assert.equal(typedAddress(wrong), null, wrong);
  assert.equal(typedAddress("tel:112", true), null);
  assert.equal(readAddress("# High tide"), null);
});

test("an address runs nothing, whatever stands before it", () => {
  for (const wrong of [
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "java\tscript:alert(1)",
    "\u0001javascript:alert(1)",
    "vbscript:x",
    "data:text/html,x",
    ["file:", "etc"].join("///"),
    "",
  ])
    assert.equal(safeAddress(wrong), false, JSON.stringify(wrong));
  for (const good of ["https://example.com", "tides/today", "//example.com/a", "?day=2"])
    assert.equal(safeAddress(good), true, good);
  assert.equal(words("[a](javascript:alert(1))"), "[a](javascript:alert(1))");
  assert.equal(words("![a](mailto:x)"), "![a](mailto:x)");
  assert.equal(words("<script>alert(1)</script>"), "<script>alert(1)</script>");
});

test("a paste stays text", () => {
  const paste = (marked, pasted) => {
    const [text, start, end] = read(marked);
    const change = pasteChange(text, start, end, pasted);
    return change && show(text, change);
  };
  assert.equal(
    paste("Read ‹the guide› now", " https://example.com/guide\n"),
    "Read [the guide](https://example.com/guide)| now",
  );
  assert.equal(paste("Read | now", "https://example.com/guide"), null);
  assert.equal(paste("‹https://example.com/a›", "https://example.com/b"), null);
  assert.equal(paste("|", "One\r\nTwo"), null);
  assert.equal(paste("|", "\u2022\tOne\r\n\u2022\tTwo"), "- One\n- Two|");
  assert.equal(cleanPaste("1.\tOne\n2)\tTwo\no\tsub"), "1. One\n2. Two\n- sub");
  assert.equal(cleanPaste("light\u00adhouse"), "lighthouse");
  assert.equal(cleanPaste("Lamp\u200b and rope\u200b"), "Lamp and rope");
  // It divides words where nobody writes a space.
  assert.equal(
    cleanPaste("\u0e2a\u0e27\u0e31\u0e2a\u200b\u0e14\u0e35"),
    "\u0e2a\u0e27\u0e31\u0e2a\u200b\u0e14\u0e35",
  );
  assert.equal(cleanPaste("\u00b7\u00a0\u00a0\u00a0First"), "- First");
  assert.equal(cleanPaste("o no, 3) is a rule"), "o no, 3) is a rule");
});

test("words are counted in every script", () => {
  assert.equal(countWords(""), 0);
  assert.equal(countWords("The lock-keeper isn’t here."), 4);
  assert.equal(countWords("## One\n\n- **Two** [three](https://example.com/four)"), 3);
  assert.equal(countWords("हिन्दी में"), 2);
  assert.equal(countWords("港の時間"), 4);
  assert.equal(countWords("iPhone 港"), 2);
  assert.equal(minutesToRead(40), 1);
  assert.equal(minutesToRead(520), 3);
});

test("words inside a line", () => {
  assert.equal(words("shows **when** and _how_ high"), "shows <b>when</b> and <i>how</i> high");
  assert.equal(words("***both***"), "<i><b>both</b></i>");
  assert.equal(words("**bold _and_ more**"), "<b>bold <i>and</i> more</b>");
  assert.equal(words("*foo**bar*"), "<i>foo**bar</i>");
  assert.equal(words("snake_case_name and 2 * 3 * 4"), "snake_case_name and 2 * 3 * 4");
  assert.equal(words("light*house*"), "light<i>house</i>");
  assert.equal(words("`a **b**` and ``a ` b``"), "<code>a **b**</code> and <code>a ` b</code>");
  assert.equal(words("a ` b"), "a ` b");
  assert.equal(words("*[a*](./b)"), "*<a ./b>a*</a>");
  assert.equal(words('[**a** b](/c "Title")'), "<a /c><b>a</b> b</a>");
  assert.equal(words("[a](/b_(c))"), "<a /b_(c)>a</a>");
  assert.equal(words("![A red [hut]](./hut.svg)"), '<img ./hut.svg "A red [hut]">');
  assert.equal(words("[![a](./b.svg)](/c)"), '<a /c><img ./b.svg "a"></a>');
  assert.equal(words("\\*no\\* \\![a](/b)"), "*no* !<a /b>a</a>");
  assert.equal(
    words("<https://example.com/a>"),
    "<a https://example.com/a>https://example.com/a</a>",
  );
  assert.equal(words("one\ntwo  \nthree\\\nfour"), "one two<br>three<br>four");
});

test("the parts of a page", () => {
  assert.equal(markdown("# A\n## B ##\ntext"), "<h1>A</h1><h2>B</h2><p>text</p>");
  assert.equal(markdown("Title\n=====\n\nSub\n---"), "<h1>Title</h1><h2>Sub</h2>");
  assert.equal(markdown("one\n\n---\n\n***"), "<p>one</p><hr><hr>");
  assert.equal(markdown("#hash and\n#1"), "<p>#hash and #1</p>");
  assert.equal(
    markdown("- a\n- b\n  - c\n1. d\n2. e"),
    "<ul><li><p>a</p></li><li><p>b</p><ul><li><p>c</p></li></ul></li></ul>" +
      "<ol 1><li><p>d</p></li><li><p>e</p></li></ol 1>",
  );
  assert.equal(
    markdown("3. a\n\n4. b\n\n   more"),
    "<ol 3 loose><li><p>a</p></li><li><p>b</p><p>more</p></li></ol 3>",
  );
  assert.equal(markdown("- a\nlazy\n\nafter"), "<ul><li><p>a lazy</p></li></ul><p>after</p>");
  assert.equal(
    markdown("> a\n> - b\n\n> c"),
    "<quote><p>a</p><ul><li><p>b</p></li></ul></quote><quote><p>c</p></quote>",
  );
  assert.equal(
    markdown("```sh\nls\n\n# no\n```\nafter\n~~~\nopen"),
    "<pre>ls\n\n# no</pre><p>after</p><pre>open</pre>",
  );
  assert.equal(markdown("2027 was wet\n5. no list"), "<p>2027 was wet 5. no list</p>");
  assert.equal(markdown("\r\none\r\n\r\ntwo\r\n"), "<p>one</p><p>two</p>");
  assert.equal(markdown(""), "");
});

test("a part that did not change stays the same object, and no part stands twice", () => {
  const read = markdownReader();
  const before = read("Same\n\nOld\n\nSame\n\nEnd");
  const after = read("Same\n\nNew\n\nMore\n\nSame\n\nSame\n\nEnd");
  assert.equal(after[0], before[0]);
  assert.notEqual(after[1], before[1]);
  assert.equal(after[3], before[2]);
  assert.equal(after.at(-1), before.at(-1));
  assert.equal(new Set(after).size, after.length);
});

test("a hostile text takes no longer than any other", () => {
  const many = (sign) => sign.repeat(40_000 / sign.length);
  const started = performance.now();
  for (const sign of ["[", "![", "](", "*", "*a ", "a* ", "_a *b ", "`a``", "<", "<https://a", ">"])
    markdown(many(sign));
  for (const sign of ["- ", "[a](", "> - ", "\\", "a\n", "- a\n\n", "> a\n", "1. "])
    markdown(many(sign));
  countWords(many("a'"));
  assert.ok(performance.now() - started < 3000, `${performance.now() - started} ms`);
});

test("the largest heading is found wherever it stands", () => {
  const largest = (text) => largestHeading(markdownReader()(text));
  assert.equal(largest("## One\n\n### Two"), 2);
  assert.equal(largest("### One\n\n> # Two"), 1);
  assert.equal(largest("#### One\n\n- entry\n\n  ### Two"), 3);
  assert.equal(largest("Only words"), 6);
});
