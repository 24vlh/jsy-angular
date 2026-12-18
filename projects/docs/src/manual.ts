import { JsyButton, JsyDialog, JsyIcon } from "@24vlh/jsy-angular";
import { type JsyCodeCopyRequest, JsyCodeFiles } from "@24vlh/jsy-angular/operations";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, computed, input, type OnInit, signal } from "@angular/core";
import { ExampleFiles } from "./imports";

const examples = {
  queue: "tidal-cinema",
  video: "tide-studio",
  images: "harbour-prints",
  carousel: "film-programme",
  bookmarks: "sound-journal",
  "answer-cards": "tide-practice",
  sharing: "film-links",
  code: "badge-source",
  inspection: "document-review",
  trends: "gateway-history",
  metrics: "gateway-monitor",
  reading: "light-journal",
  developer: "kit-handbook",
  "live-logs": "transfer-monitor",
  cards: "report-panel",
  "date-time": "visit-editor",
  display: "reading-preview",
  fields: "report-fields",
  files: "report-attachments",
  "guided-forms": "report-plan",
  menus: "station-commands",
  notifications: "report-results",
  batch: "station-rollout",
  outcomes: "archive-results",
  quantities: "depth-editor",
  "record-inspector": "archive-desk",
  records: "station-table",
  review: "report-schedule",
  "searchable-selection": "station-search",
  tabs: "station-views",
  workspace: "log-workspace",

  buttons: "reading-list",
  dialogs: "report-editor",
  reorder: "quick-access",
};

@Component({
  selector: "guide-implementation",
  imports: [JsyButton, JsyCodeFiles],
  host: { "[class.jsy-manual__body]": "entry() && !inDialog()" },
  templateUrl: "./implementation.html",
})
export class GuideImplementation extends ExampleFiles implements OnInit {
  readonly entry = input<string>();
  readonly inDialog = input(false);
  readonly films = computed(() => {
    if (this.example() === "queue") {
      if (this.entry() === "study-pair.component.ts") return ["north-basin", "south-quay"];
      if (this.entry() === "chapter-notes.ts") return ["south-quay"];
      return ["north-basin", "outer-pier", "south-quay"];
    }
    if (this.example() !== "video") return [];
    if (this.entry() === "basin-lesson.component.ts") return ["north-basin"];
    if (this.entry() === "preview-gate.ts") return ["south-quay"];
    return ["outer-pier", "south-quay"];
  });
  readonly sources = computed(() => {
    const roles =
      this.entry() && this.files().length === 2
        ? ["HTML", "TypeScript"]
        : ["Component", "Template", "Service", "Data"];
    return this.files().map((file, i) => ({
      id: roles[i].toLowerCase(),
      label: roles[i],
      name: file.name,
      source: file.code,
      revision: file.name,
    }));
  });
  readonly labels = {
    wrap: "Wrap lines",
    copy: "Copy",
    copyName: (name: string) => `Copy ${name}`,
    empty: "No files available.",
    copying: "Copying…",
    copied: (name: string) => `Copied ${name}`,
    manual: "Use your device’s Copy command on the source text.",
  };
  readonly prefix = computed(() =>
    this.inDialog() ? "dialog-files" : this.entry() ? "quick-files" : "full-files",
  );
  readonly component = computed(() => {
    const ts = this.files().find((file) => file.name.endsWith(".ts"));
    if (!ts) return null;
    const name = ts.code.match(/export class (\w+)/)?.[1];
    const selector = ts.code.match(/selector: "([\w-]+)"/)?.[1];
    const parentImport = `import { ${name} } from "./${ts.name.replace(/\.ts$/, "")}";`;
    return { name, tag: `<${selector} />`, file: ts.name, parentImport };
  });

  async copy(request: JsyCodeCopyRequest) {
    try {
      await navigator.clipboard.writeText(request.source);
      request.complete("copied");
    } catch {
      request.complete("denied");
    }
  }

  ngOnInit() {
    void this.load();
  }

  protected override names() {
    const entry = this.entry();
    if (entry?.endsWith(".component.ts")) return [entry.replace(/\.ts$/, ".html"), entry];
    if (entry) return [entry];
    const example = this.example();
    if (!(example in examples)) throw new Error("Missing implementation");
    const basename = examples[example as keyof typeof examples];
    const files = [
      `${basename}.component.ts`,
      `${basename}.component.html`,
      `${basename}.service.ts`,
    ];
    if (example === "reorder") files.push("tools.ts");
    return files;
  }
}

@Component({
  selector: "section[guideExample]",
  imports: [JsyIcon, JsyButton, JsyDialog, GuideImplementation],
  templateUrl: "./manual.html",
  host: { class: "jsy-manual__example", "[attr.aria-label]": "heading()" },
})
export class GuideExample {
  readonly icons = core;
  readonly example = input.required<keyof typeof examples>();
  readonly entry = input<string>();
  readonly heading = input.required<string>();
  readonly instructions = input.required<string>();
  readonly titleId = computed(() => `source-${this.example()}-${this.entry() ?? "full"}`);
  readonly opened = signal(false);
}
