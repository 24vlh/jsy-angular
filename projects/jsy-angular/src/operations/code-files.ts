import { NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from "@angular/core";
import { JsyTabs } from "../tabs";
import { JsyCodeBlock, type JsyCodeLabels } from "./code-block";
import { chooseFile, codeTabs, type JsyCodeCopyRequest, type JsyCodeFile } from "./code-state";

export interface JsyCodeFilesLabels extends JsyCodeLabels {
  readonly empty: string;
  readonly copying: string;
  readonly copied: (filename: string) => string;
  readonly manual: string;
}

type CopyState = "idle" | "copied" | "denied" | JsyCodeCopyRequest;

@Component({
  selector: "jsy-code-files",
  host: { "(focusout)": "restoreFocus($event)" },
  imports: [JsyTabs, JsyCodeBlock, NgTemplateOutlet],
  template: `
    <ng-template #listing>
      @if (active(); as file) {
        <jsy-code-block #block [source]="file.source" [caption]="file.name" [labels]="labels()"
          [focusableWhenWrapped]="true" [wrapped]="wrapped()" (wrappedChange)="wrap($event)" [numbered]="numbered() && state() !== 'denied'"
          [copyAllowed]="file.copyAllowed !== false" [message]="message()" (copyRequested)="copy(file, block)"/>
      }
    </ng-template>
    @if (tabs().length > 1) {
      <jsy-tabs [label]="label()" [idPrefix]="idPrefix()" [items]="tabs()" [activeId]="active()?.id ?? null"
        (selectionRequested)="select($event)">
        <ng-template><ng-container [ngTemplateOutlet]="listing"/></ng-template>
      </jsy-tabs>
    } @else if (active()) {
      <ng-container [ngTemplateOutlet]="listing"/>
    } @else {
      <p role="status" tabindex="-1">{{labels().empty}}</p>
    }
  `,
})
export class JsyCodeFiles {
  readonly files = input.required<readonly JsyCodeFile[]>();
  readonly idPrefix = input.required<string>();
  readonly label = input.required<string>();
  readonly labels = input.required<JsyCodeFilesLabels>();
  readonly currentFileId = input<string | null>(null);
  readonly numbered = input(true);
  readonly fileRequested = output<string>();
  readonly wrapChanged = output<boolean>();
  readonly copyRequested = output<JsyCodeCopyRequest>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly destroy = inject(DestroyRef);
  protected readonly tabs = computed(() => codeTabs(this.files()));
  protected readonly wrapped = signal(true);
  protected readonly active = linkedSignal<string | null, JsyCodeFile | undefined>({
    source: this.currentFileId,
    computation: (id, previous) =>
      chooseFile(
        this.files(),
        previous && previous.source === id ? (previous.value?.id ?? id) : id,
      ),
  });
  // Replacing the immutable file object invalidates the reply even when its ID survives.
  protected readonly state = linkedSignal<CopyState>(() => {
    this.active();
    return "idle";
  });
  protected readonly message = computed(() => {
    switch (this.state()) {
      case "idle":
        return "";
      case "copied":
        return this.labels().copied(this.active()?.name ?? "");
      case "denied":
        return this.labels().manual;
      default:
        return this.labels().copying;
    }
  });

  // Crossing the one-file boundary replaces both the tab strip and the listing.
  protected restoreFocus(event: FocusEvent) {
    if (event.relatedTarget) return;
    const origin = event.target as HTMLElement;
    queueMicrotask(() => {
      const doc = this.host.ownerDocument;
      if (!this.host.isConnected || origin.isConnected || doc.activeElement !== doc.body) return;
      this.host
        .querySelector<HTMLElement>('[role="tab"][aria-selected="true"], pre, p[role="status"]')
        ?.focus();
    });
  }

  protected select(id: string) {
    this.active.set(chooseFile(this.files(), id));
    this.state.set("idle");
    this.fileRequested.emit(id);
  }

  protected wrap(value: boolean) {
    this.wrapped.set(value);
    this.wrapChanged.emit(value);
  }

  protected copy(file: JsyCodeFile, block: JsyCodeBlock) {
    if (file !== this.active() || file.copyAllowed === false || !file.source) return;
    const request: JsyCodeCopyRequest = {
      id: file.id,
      revision: file.revision,
      source: file.source,
      complete: (result) => {
        if (this.destroy.destroyed || this.state() !== request) return;
        this.state.set(result);
        if (result === "denied") {
          afterNextRender(
            () => {
              if (this.state() === "denied" && this.active() === file) block.selectSource();
            },
            { injector: this.injector },
          );
        }
      },
    };
    this.state.set(request);
    this.copyRequested.emit(request);
  }
}
