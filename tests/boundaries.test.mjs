import assert from "node:assert/strict";
import test from "node:test";
import { checkCode, checkTemplate } from "../scripts/boundaries.mjs";

test("native markup and class bindings pass", () => {
  checkTemplate(
    '<button class="jsy-button" [disabled]="pending()" [class.jsy-button--primary]="primary()">Save</button>',
  );
  checkCode(
    "@Component({templateUrl: './button.html',host: {class: 'jsy-button'}}) class Action {}",
  );
});

test("only a long list may tell the browser that it holds its rows itself", () => {
  const rows = "projects/jsy-angular/src/hold-rows.ts";
  checkCode('content.style.overflowAnchor = "none";', rows);
  for (const [code, file] of [
    ['content.style.overflowAnchor = "none";', "other.ts"],
    ['content.style.overflowAnchor = "none";', "projects/jsy-angular/src/row-window.ts"],
    ['content.style.overflow = "auto";', rows],
    ["content.style.top = place.top;", rows],
    ['part.style.overflowAnchor = "none";', "projects/jsy-angular/src/position.ts"],
  ])
    assert.throws(() => checkCode(code, file), /Visual rules/, code);
});

test("only the measured place of a floating part may be written", () => {
  const place = "projects/jsy-angular/src/position.ts";
  checkCode("part.style.left = place.left;", place);
  assert.throws(() => checkCode("part.style.color = ink;", place), /Visual rules/);
  assert.throws(() => checkCode("part.style.left = place.left;", "other.ts"), /Visual rules/);
  checkCode('root.style.setProperty("--jsy-bars-height", height);', place);
  assert.throws(() => checkCode('root.style.setProperty("color", ink);', place), /Visual rules/);
  assert.throws(
    () => checkCode('root.style.setProperty("--jsy-bars-height", height);', "other.ts"),
    /Visual rules/,
  );
  checkCode('new Intl.NumberFormat("en", { style: "unit", unit: "byte" });');
});

test("a value from the data reaches JSY CSS only by its documented name", () => {
  checkTemplate('<div [style.--jsy-media-ratio]="ratio()"></div>');
  checkCode("@Component({host:{'[style.--jsy-media-ratio]':'ratio()'}}) class Picture {}");
  assert.throws(() => checkTemplate('<div [style.--own-size]="size()"></div>'), /Visual rules/);
  assert.throws(
    () => checkCode("@Component({host:{'[style.--own-size]':'size()'}}) class Picture {}"),
    /Visual rules/,
  );
});

test("styles in markup fail in inline and external templates", () => {
  for (const html of [
    '<div style="width: 20px"></div>',
    '@if (ready) {<a [style.color]="ink"></a>}',
    '<span [ngStyle]="rules"></span>',
    '<div [attr.style]="rules"></div>',
    "<style>.sample { color: red }</style>",
    '<link rel="stylesheet" href="other.css">',
  ]) {
    assert.throws(() => checkTemplate(html), /Visual rules/);
    assert.throws(
      () => checkCode(`@Component({template: ${JSON.stringify(html)}}) class Demo {}`),
      /Visual rules/,
    );
  }
});

test("metadata, host bindings and direct style writes fail", () => {
  for (const code of [
    "@Component({styles:['.x{}']}) class Demo {}",
    "@Component({styleUrl:'demo.scss'}) class Demo {}",
    "@Directive({host:{'[style.color]':'ink'}}) class Demo {}",
    "class Demo { @HostBinding('style.width') width = 42; }",
    "parent.style.minHeight = '24px';",
    "el['style'].setProperty('color', ink);",
    "renderer.setStyle(el, 'top', '3px');",
    "el.setAttribute('style', css);",
    "import './theme.css';",
  ]) {
    assert.throws(() => checkCode(code), /Visual rules/);
  }
});
