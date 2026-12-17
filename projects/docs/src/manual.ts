import { JsyButton, JsyDialog, JsyTabs } from "@24vlh/jsy-angular";
import { NgTemplateOutlet } from "@angular/common";
import { Component, computed, input, linkedSignal, type OnInit, signal } from "@angular/core";
import { ExampleFiles } from "./imports";

// Bind text nodes only. The source is never parsed as HTML or run by the viewer.
function highlight(line: string) {
  const tokens =
    /(<!--.*?-->|\/\/.*$)|("[^"]*"|'[^']*')|(<\/?[\w-]+|\b(?:const|let|function|return|if|else|for|of|true|false|null|new|import|from|class|export|async|await|readonly|private|type|this|void)\b)/g;
  const parts: { text: string; style: string }[] = [];
  let at = 0;
  for (const token of line.matchAll(tokens)) {
    if (at < token.index) parts.push({ text: line.slice(at, token.index), style: "" });
    const style = token[1] ? "comment" : token[2] ? "literal" : "keyword";
    parts.push({ text: token[0], style: `jsy-code__${style}` });
    at = token.index + token[0].length;
  }
  if (at < line.length) parts.push({ text: line.slice(at), style: "" });
  return parts;
}

const examples = {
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
  imports: [JsyButton, JsyTabs, NgTemplateOutlet],
  host: { "[class.jsy-manual__body]": "entry() && !inDialog()" },
  templateUrl: "./implementation.html",
})
export class GuideImplementation extends ExampleFiles implements OnInit {
  readonly entry = input<string>();
  readonly inDialog = input(false);
  readonly tabs = computed(() => {
    const roles =
      this.entry() && this.files().length === 2
        ? ["HTML", "TypeScript"]
        : ["Component", "Template", "Service", "Data"];
    return this.files().map((file, i) => ({
      id: roles[i].toLowerCase(),
      label: roles[i],
      file,
    }));
  });
  readonly selected = linkedSignal(() => this.tabs()[0]?.id ?? "");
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
  readonly current = computed(() => {
    const tab = this.tabs().find((item) => item.id === this.selected());
    if (!tab) return null;
    return { ...tab.file, lines: tab.file.code.split("\n").map(highlight) };
  });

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
  imports: [JsyButton, JsyDialog, GuideImplementation],
  templateUrl: "./manual.html",
  host: { class: "jsy-manual__example", "[attr.aria-label]": "heading()" },
})
export class GuideExample {
  readonly example = input.required<keyof typeof examples>();
  readonly entry = input<string>();
  readonly heading = input.required<string>();
  readonly instructions = input.required<string>();
  readonly titleId = computed(() => `source-${this.example()}-${this.entry() ?? "full"}`);
  readonly opened = signal(false);
}
