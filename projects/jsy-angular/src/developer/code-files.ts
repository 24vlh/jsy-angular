import { NgTemplateOutlet } from "@angular/common";
import {
  booleanAttribute,
  Component,
  computed,
  input,
  isDevMode,
  linkedSignal,
  model,
  output,
} from "@angular/core";
import { uniqueId } from "../ids";
import { keepFocus } from "../keep-focus";
import { injectLabels, type JsyCodeFilesLabels } from "../labels";
import { JsyTabs } from "../tabs";
import { CODE_WORDS, JsyCodeBlock } from "./code-block";
import { chooseFile, codeTabs, fileLanguage, fileProblem, type JsyCodeFile } from "./code-state";

/** Files that belong together, each in its own tab. One file shows without tabs. */
@Component({
  selector: "jsy-code-files",
  imports: [JsyTabs, JsyCodeBlock, NgTemplateOutlet],
  template: `
    <ng-template #listing>
      @if (active(); as file) {
        <jsy-code-block [source]="file.source" [caption]="file.name" [language]="fileLanguage(file)"
          [labels]="words()" [(wrapped)]="wrapped" [numbered]="numbered()"
          [copyAllowed]="file.copyAllowed !== false" [copyWith]="copyWith()"/>
      }
    </ng-template>
    @if (tabs().length > 1) {
      <jsy-tabs [label]="label() ?? words().files" [idPrefix]="idPrefix()" [items]="tabs()"
        [activeId]="active()?.id ?? null" (activeIdChange)="select($event)">
        <ng-template><ng-container [ngTemplateOutlet]="listing"/></ng-template>
      </jsy-tabs>
    } @else if (active()) {
      <ng-container [ngTemplateOutlet]="listing"/>
    } @else {
      <p role="status" tabindex="-1">{{words().empty}}</p>
    }
  `,
})
export class JsyCodeFiles {
  readonly files = input.required<readonly JsyCodeFile[]>();
  /** Names the tabs for people who jump between regions. */
  readonly label = input<string>();
  readonly idPrefix = input(uniqueId("files"));
  /** The file to open. Another value opens another file, a click does so too. */
  readonly activeId = input<string | null>(null);
  readonly wrapped = model(true);
  readonly numbered = input(true, { transform: booleanAttribute });
  /** Another way to the clipboard. When it fails, the text is selected for the reader. */
  readonly copyWith = input<((source: string) => Promise<void>) | null>(null);
  readonly labels = input<Partial<JsyCodeFilesLabels>>({});
  readonly activeIdChange = output<string>();

  protected readonly fileLanguage = fileLanguage;
  protected readonly words = injectLabels(
    "codeFiles",
    { ...CODE_WORDS, files: "Files", empty: "No files" },
    this.labels,
  );
  protected readonly tabs = computed(() => {
    const problem = isDevMode() ? fileProblem(this.files()) : null;
    if (problem) throw new Error(problem);
    return codeTabs(this.files());
  });
  protected readonly active = linkedSignal<string | null, JsyCodeFile | undefined>({
    source: this.activeId,
    computation: (id, previous) =>
      chooseFile(
        this.files(),
        previous && previous.source === id ? (previous.value?.id ?? id) : id,
      ),
  });

  constructor() {
    // Crossing the one-file boundary replaces both the tab strip and the listing.
    keepFocus(
      () => [this.tabs(), this.active()],
      (host) => host.querySelector('[role="tab"][aria-selected="true"], pre, p[role="status"]'),
    );
  }

  protected select(id: string) {
    this.active.set(chooseFile(this.files(), id));
    this.activeIdChange.emit(id);
  }
}
