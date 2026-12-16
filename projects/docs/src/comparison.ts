import { JsyButton } from "@24vlh/jsy-angular";
import { Component, computed, input, signal } from "@angular/core";

type Example = keyof typeof dependencies;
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
    if (this.example() === "reorder") names.push("tools.js");
    if (this.example() === "review") names.push("schedule.js");
    if (this.example() === "outcomes") names.push("archive.js");
    if (this.example() === "records") names.push("stations.js");
    if (this.example() === "record-inspector") names.push("records.js");
    if (this.example() === "files") names.push("attachments.js");
    if (this.example() === "guided-forms") names.push("plan.js");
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
  cards: ["icon", "button", "field", "choice", "card", "data", "dialog", "table", "trend"],
  reorder: ["button", "icon", "choice", "reorder"],
  review: ["button", "field", "comparison", "dependencies", "dialog", "notice", "disclosure"],
  outcomes: [
    "button",
    "field",
    "choice",
    "outcomes",
    "progress",
    "status",
    "dialog",
    "comparison",
    "dependencies",
    "notice",
    "disclosure",
  ],
  records: ["button", "field", "table", "pagination"],
  workspace: ["button", "field", "data", "icon"],
  quantities: ["button", "field", "quantity"],
  "date-time": ["button", "field", "date-time"],
  "guided-forms": ["button", "field", "choice", "steps", "disclosure"],
  files: ["button", "field", "choice", "file", "icon"],
  "record-inspector": ["button", "field", "choice", "collection", "notice", "dialog"],
  menus: ["button", "choice", "icon", "status", "popover", "menu"],
  "searchable-selection": ["button", "icon", "field", "combobox"],
  notifications: ["button", "choice", "notice", "toast"],
  tabs: ["button", "choice", "status", "tabs"],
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
    ...(this.example() === "reorder" ? ["patterns/launcher.css"] : []),
    ...(this.example() === "workspace" ? ["patterns/workspace.css"] : []),
  ]);
  readonly reference = computed(() => {
    if (this.example() === "review") return "plan";
    if (this.example() === "outcomes") return "transfers";
    return this.example() === "display" ? "colour" : this.example();
  });
  readonly code = computed(() => {
    const example = this.example();
    const names = {
      cards: "JsyButton, JsyDialog",
      reorder: "JsyButton",
      outcomes: "JsyButton",
      records: "JsyButton",
      workspace: "JsyButton",
      display: "JsyButton, JsyDisplayControls, type JsyDisplaySettings, JsySurface",
      dialogs: "JsyButton, JsyDialog",
      buttons: "JsyButton",
      menus: "JsyButton, type JsyCommand, JsyCommandMenu",
      "searchable-selection": "JsyButton",
      quantities: "JsyButton",
      "date-time": "JsyButton",
      "guided-forms": "JsyButton",
      files: "JsyButton",
      "record-inspector": "JsyButton, JsyDialog",
      fields: "JsyButton",
      notifications: "type JsyAnnouncement, JsyAnnouncements, JsyButton",
      tabs: "JsyButton, type JsyTab, JsyTabs",
    };
    if (example === "review")
      return 'import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";\nimport { JsyReview } from "@24vlh/jsy-angular/operations";';
    const root = `import { ${names[example]} } from "@24vlh/jsy-angular";`;
    if (example === "outcomes")
      return `${root}\nimport { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";\nimport { JsyOutcomes, type JsyRetryReview } from "@24vlh/jsy-angular/operations";`;
    if (example === "reorder")
      return `${root}\nimport { JsyReorder, type JsyOrderProposal, type JsyOrderSnapshot, type JsyReorderLabels } from "@24vlh/jsy-angular/operations";`;
    if (example === "records")
      return `${root}\nimport { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";\nimport { JsyResultWindow, JsySort } from "@24vlh/jsy-angular/operations";`;
    if (example === "workspace")
      return `${root}\nimport { JsyWorkspace } from "@24vlh/jsy-angular/operations";`;
    if (example === "record-inspector")
      return `${root}\nimport { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";\nimport { JsyScopedSelection } from "@24vlh/jsy-angular/operations";`;
    if (example === "files")
      return `${root}\nimport { JsyFileChooser } from "@24vlh/jsy-angular/forms";`;
    if (example === "guided-forms")
      return `${root}\nimport { JsyField, JsyFieldControl, JsyFormStep, JsyGuidedForm, type JsyReviewRequest } from "@24vlh/jsy-angular/forms";`;
    if (example === "quantities")
      return `${root}\nimport { JsyQuantity, type JsyQuantityEdit } from "@24vlh/jsy-angular/forms";`;
    if (example === "date-time")
      return `${root}\nimport { JsyDateTime, type JsyDateTimeParts } from "@24vlh/jsy-angular/forms";`;
    if (example === "searchable-selection")
      return `${root}\nimport { type JsySearchChoice, type JsySearchOption, type JsySearchQuery, type JsySearchResults, JsySearchSelect } from "@24vlh/jsy-angular/forms";`;
    return example === "fields" || example === "dialogs" || example === "cards"
      ? `${root}\nimport { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";`
      : root;
  });
}
