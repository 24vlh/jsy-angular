import { JsyButton } from "@24vlh/jsy-angular";
import { Component, computed, input, signal } from "@angular/core";

type Example = "dialogs" | "buttons" | "fields" | "display";
type File = { name: string; code: string };

@Component({
  selector: "guide-source",
  imports: [JsyButton],
  templateUrl: "./source.html",
})
class Source {
  readonly example = input.required<Example>();
  readonly language = input.required<"angular" | "native">();
  readonly files = signal<File[]>([]);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly message = signal("");

  async load() {
    if (this.files().length || this.loading()) return;
    this.failed.set(false);
    this.loading.set(true);
    const name = this.language();
    const names = [`${name}.html`, name === "angular" ? "angular.ts" : "native.js"];
    try {
      this.files.set(
        await Promise.all(
          names.map(async (name) => {
            const response = await fetch(`/examples/${this.example()}/${name}`);
            const code = await response.text();
            if (!response.ok || code.startsWith("<!doctype")) throw new Error("Missing example");
            return { name, code };
          }),
        ),
      );
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  async copy(file: File) {
    this.message.set("");
    try {
      await navigator.clipboard.writeText(file.code);
      this.message.set(`Copied ${file.name}`);
    } catch {
      this.message.set("Select the code and copy it manually.");
    }
  }
}

const dependencies = {
  display: ["button", "card", "segmented", "field", "choice"],
  buttons: ["button", "choice"],
  fields: ["button", "field"],
  dialogs: ["button", "field", "dialog"],
};

@Component({
  selector: "guide-comparison",
  imports: [Source],
  templateUrl: "./comparison.html",
  host: { class: "jsy-stack" },
})
export class Comparison {
  readonly example = input.required<Example>();
  readonly imports = computed(() => [
    "foundation.css",
    ...dependencies[this.example()].map((name) => `components/${name}.css`),
  ]);
  readonly reference = computed(() => (this.example() === "display" ? "colour" : this.example()));
  readonly code = computed(() => {
    const example = this.example();
    const names =
      example === "display"
        ? "JsyButton, JsyDisplayControls, type JsyDisplaySettings, JsySurface"
        : example === "dialogs"
          ? "JsyButton, JsyDialog"
          : "JsyButton";
    const root = `import { ${names} } from "@24vlh/jsy-angular";`;
    return example === "fields" || example === "dialogs"
      ? `${root}\nimport { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`
      : root;
  });
}
