// Reads from the source what an application can call: the public methods of every exported class,
// also those that it has from a class it extends.
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import ts from "typescript";

const source = resolve("projects/jsy-angular/src");
const hidden = ts.ModifierFlags.Private | ts.ModifierFlags.Protected;
// Angular calls these.
const lifecycle = /^ng[A-Z]/;

const internal = (member) =>
  ts.getJSDocTags(member).some(({ tagName }) => tagName.text === "internal");
const callable = (member) =>
  ts.isMethodDeclaration(member) ||
  (ts.isPropertyDeclaration(member) &&
    member.initializer !== undefined &&
    ts.isArrowFunction(member.initializer));

/** Names such as "JsyNotify.show". The testing entry is for tests only and stays out. */
export function publicMethods() {
  const entries = readdirSync(source, { recursive: true })
    .filter((file) => file.endsWith("public-api.ts") && !file.startsWith("testing"))
    .map((file) => join(source, file));
  const { options } = ts.getParsedCommandLineOfConfigFile(
    "projects/jsy-angular/tsconfig.json",
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic(problem) {
        throw new Error(ts.flattenDiagnosticMessageText(problem.messageText, "\n"));
      },
    },
  );
  const program = ts.createProgram(entries, options);
  const checker = program.getTypeChecker();
  const names = new Set();
  for (const entry of entries) {
    const file = checker.getSymbolAtLocation(program.getSourceFile(entry));
    for (const exported of checker.getExportsOfModule(file)) {
      const symbol =
        exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
      const [declaration] = symbol.declarations ?? [];
      if (!declaration || !ts.isClassDeclaration(declaration)) continue;
      const members = [
        checker.getDeclaredTypeOfSymbol(symbol),
        // Its static methods.
        checker.getTypeOfSymbol(symbol),
      ].flatMap((type) => checker.getPropertiesOfType(type));
      for (const { valueDeclaration: member } of members) {
        // What comes from the language, such as the parts of an error, is not of the library.
        if (!member?.getSourceFile().fileName.startsWith(source)) continue;
        if (!callable(member) || internal(member)) continue;
        if (ts.getCombinedModifierFlags(member) & hidden) continue;
        const name = member.name.getText();
        if (!lifecycle.test(name)) names.add(`${declaration.name.text}.${name}`);
      }
    }
  }
  return names;
}
