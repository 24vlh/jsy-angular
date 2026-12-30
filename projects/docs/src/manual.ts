import { JsyButton, JsyDialog, JsyIcon } from "@24vlh/jsy-angular";
import { JsyCodeFiles } from "@24vlh/jsy-angular/developer";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, computed, input, type OnInit, signal } from "@angular/core";
import { type Example, ExampleFiles } from "./imports";

const examples = {
  queue: "tidal-cinema",
  video: "tide-studio",
  embeds: "film-evening",
  images: "harbour-prints",
  "picture-grid": "harbour-archive",
  "picture-spots": "station-notes",
  carousel: "film-programme",
  bookmarks: "sound-journal",
  "answer-cards": "tide-practice",
  sharing: "film-links",
  inspection: "document-review",
  trends: "gateway-history",
  metrics: "gateway-monitor",
  reading: "light-journal",
  developer: "kit-handbook",
  "live-logs": "transfer-monitor",
  history: "warning-history",
  charts: "ferry-traffic",
  calendar: "tide-month",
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
  editor: "news-editor",
  "tag-field": "film-keywords",
  tabs: "station-views",
  "panel-layout": "folder-copies",
  "data-states": "report-search",
  "form-session": "station-report",
  settings: "station-settings",
  "described-forms": "tour-plan",
  "search-and-commands": "library-search",
  filters: "library-filters",
  "load-more": "harbour-log",
  "table-selection": "report-desk",
  "long-table": "crossing-log",
  "site-header": "harbour-site",

  buttons: "reading-list",
  dialogs: "report-editor",
  reorder: "quick-access",
  consent: "harbour-journal",
  "short-forms": "watch-invitation",
  "sign-in": "harbour-desk",
  inbox: "watch-inbox",
  comments: "article-comments",
  uploads: "library-upload",
  "running-work": "station-copies",
  "app-shell": "station-frame",
  "live-events": "harbour-programme",
  previews: "station-films",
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
  /** Files to show as they are, such as the configuration of an application. */
  readonly show = input<readonly string[]>();
  readonly films = computed(() => {
    if (this.example() === "queue") {
      if (this.entry() === "study-pair.component.ts") return ["north-basin", "south-quay"];
      if (this.entry() === "chapter-notes.ts") return ["south-quay"];
      return ["north-basin", "outer-pier", "south-quay"];
    }
    if (this.example() === "embeds") return this.entry() ? [] : ["north-basin"];
    if (this.example() !== "video") return [];
    if (["basin-lesson.component.ts", "evening-crest.ts"].includes(this.entry() ?? ""))
      return ["north-basin"];
    if (this.entry() === "preview-gate.ts") return ["south-quay"];
    return ["outer-pier", "south-quay"];
  });
  readonly sources = computed(() => {
    const roles =
      this.show() ??
      (this.entry() && this.files().length === 2
        ? ["HTML", "TypeScript"]
        : ["Component", "Template", "Service", "Data"]);
    return this.files().map((file, i) => ({
      id: roles[i].toLowerCase(),
      label: roles[i],
      name: file.name,
      source: file.code,
    }));
  });
  readonly component = computed(() => {
    const ts = this.files().find((file) => file.name.endsWith(".ts"));
    if (!ts) return null;
    const name = ts.code.match(/export class (\w+)/)?.[1];
    const selector = ts.code.match(/selector: "([\w-]+)"/)?.[1];
    const parentImport = `import { ${name} } from "./${ts.name.replace(/\.ts$/, "")}";`;
    return { name, tag: `<${selector} />`, file: ts.name, parentImport };
  });

  ngOnInit() {
    void this.load();
  }

  protected override names() {
    const show = this.show();
    if (show) return [...show];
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
  readonly example = input.required<Example>();
  readonly entry = input<string>();
  readonly show = input<readonly string[]>();
  readonly heading = input.required<string>();
  readonly instructions = input.required<string>();
  readonly titleId = computed(
    () => `source-${this.example()}-${this.entry() ?? this.show()?.[0] ?? "full"}`,
  );
  readonly opened = signal(false);
}
