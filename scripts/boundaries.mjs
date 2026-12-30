import { readFileSync } from "node:fs";
import {
  BindingType,
  parseTemplate,
  TmplAstRecursiveVisitor,
  tmplAstVisitAll,
} from "@angular/compiler";
import ts from "typescript";
import { projectFiles } from "./privacy.mjs";

function reject() {
  throw new Error("Visual rules belong in JSY CSS");
}

class TemplateCheck extends TmplAstRecursiveVisitor {
  visitTextAttribute(node) {
    if (/^(?:style|ngStyle)$/i.test(node.name)) reject();
  }
  visitBoundAttribute(node) {
    // A value that only the data knows, such as the shape of a picture, reaches JSY CSS by name.
    // Angular marks the place where an application can add a prefix.
    if (node.type === BindingType.Style && /^--(?:%NS%)?jsy-/.test(node.name)) return;
    if (node.type === BindingType.Style || /^(?:style|ngStyle)$/i.test(node.name)) reject();
  }
}

export function checkTemplate(source) {
  const tree = parseTemplate(source, "component.html");
  if (tree.errors?.length) throw new Error("Invalid Angular template");
  if (tree.styles.length || tree.styleUrls.length) reject();
  tmplAstVisitAll(new TemplateCheck(), tree.nodes);
}

// A floating part follows its button, and a message stands above the bars of the page. A long list
// holds its rows in their place itself, so the browser must not do it as well. Only what decides about
// places is written there, never a look.
const places = {
  "projects/jsy-angular/src/position.ts": /^(?:left|top)$/,
  "projects/jsy-angular/src/row-window.ts": /^overflowAnchor$/,
};

export function checkCode(source, name = "") {
  const file = ts.createSourceFile("component.ts", source, ts.ScriptTarget.Latest, true);
  function visit(node) {
    if (ts.isPropertyAssignment(node)) {
      const key = node.name.text;
      // Intl formats numbers with a "style" of its own.
      const number =
        key === "style" && /^(?:unit|percent|currency|decimal)$/.test(node.initializer.text ?? "");
      if (
        !number &&
        /^(?:styles?$|styleUrls?$|\[(?:attr\.)?(?:style(?:\.(?!--jsy-)|\])|ngStyle\]))/i.test(
          key ?? "",
        )
      )
        reject();
      // The packed types cannot name a host directive of another entry, so applications would not build.
      if (key === "hostDirectives") throw new Error("Let the application write both directives");
      if (key === "template") {
        if (!ts.isStringLiteralLike(node.initializer))
          throw new Error("Use a literal or external template");
        checkTemplate(node.initializer.text);
      }
    }
    const written = node.parent?.name?.text;
    const place =
      places[name] &&
      node.parent &&
      ts.isPropertyAccessExpression(node.parent) &&
      (places[name].test(written) ||
        (/^(?:set|remove)Property$/.test(written) &&
          /^--jsy-/.test(node.parent.parent.arguments?.[0]?.text ?? "")));
    if (
      !place &&
      ts.isPropertyAccessExpression(node) &&
      /^(?:style|cssText|setStyle|removeStyle)$/.test(node.name.text)
    )
      reject();
    if (ts.isElementAccessExpression(node) && node.argumentExpression.text === "style") reject();
    if (ts.isCallExpression(node)) {
      const method = node.expression.name?.text ?? node.expression.text;
      if (method === "setAttribute" && node.arguments.some((arg) => arg.text === "style")) reject();
      if (method === "HostBinding" && /^(?:attr\.)?style\b/.test(node.arguments[0]?.text ?? ""))
        reject();
    }
    if (ts.isStringLiteralLike(node) && /\.(?:s?css|less|sass)(?:\?|$)/i.test(node.text)) reject();
    ts.forEachChild(node, visit);
  }
  visit(file);
}

if (import.meta.main) {
  for (const name of await projectFiles()) {
    if (!/^projects\/(?:jsy-angular\/|docs\/src\/examples\/|starter\/src\/app\/)/.test(name))
      continue;
    if (/\.(?:s?css|less|sass)$/i.test(name)) reject();
    if (name.endsWith(".ts")) checkCode(readFileSync(name, "utf8"), name);
    if (name.endsWith(".html")) checkTemplate(readFileSync(name, "utf8"));
  }
  console.log("Angular styling boundaries passed.");
}
