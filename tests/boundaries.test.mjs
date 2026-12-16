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

test("only the workspace can pass its measured percentage to the CSS pattern", () => {
  const file = "projects/jsy-angular/src/operations/workspace.ts";
  const panes = '<div [style.--jsy-workspace-list.%]="listWidth()"></div>';
  checkTemplate(panes, file);
  assert.throws(() => checkTemplate(panes), /Visual rules/);
  for (const sample of [
    panes.replace("listWidth()", "36"),
    panes.replace("--jsy-workspace-list", "width"),
    panes.replace(".%", ".px"),
    panes.replace("listWidth()", "rawStyle"),
    panes.replace("<div", '<div style="background:red"'),
  ])
    assert.throws(() => checkTemplate(sample, file), /Visual rules/);
});
