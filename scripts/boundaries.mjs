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
    if (node.type === BindingType.Style || /^(?:style|ngStyle)$/i.test(node.name)) reject();
  }
}

export function checkTemplate(source) {
  const tree = parseTemplate(source, "component.html");
  if (tree.errors?.length) throw new Error("Invalid Angular template");
  if (tree.styles.length || tree.styleUrls.length) reject();
  tmplAstVisitAll(new TemplateCheck(), tree.nodes);
}

export function checkCode(source) {
  const file = ts.createSourceFile("component.ts", source, ts.ScriptTarget.Latest, true);
  function visit(node) {
    if (ts.isPropertyAssignment(node)) {
      const key = node.name.text;
      if (/^(?:styles?$|styleUrls?$|\[(?:attr\.)?(?:style[.\]]|ngStyle\]))/i.test(key ?? ""))
        reject();
      if (key === "template") {
        if (!ts.isStringLiteralLike(node.initializer))
          throw new Error("Use a literal or external template");
        checkTemplate(node.initializer.text);
      }
    }
    if (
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
    if (!name.startsWith("projects/jsy-angular/")) continue;
    if (/\.(?:s?css|less|sass)$/i.test(name)) reject();
    if (name.endsWith(".ts")) checkCode(readFileSync(name, "utf8"));
    if (name.endsWith(".html")) checkTemplate(readFileSync(name, "utf8"));
  }
  console.log("Angular styling boundaries passed.");
}
