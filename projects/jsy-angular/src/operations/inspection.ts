import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  type OnChanges,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyDialog } from "../dialog";
import {
  inspectionKey,
  inspectionPreview,
  inspectSnapshot,
  type JsyInspectionKey,
  type JsyInspectionLabels,
  type JsyInspectionPreview,
  type JsyInspectionSelection,
  type JsyInspectionSnapshot,
  retainFinding,
} from "./inspection-state";
import { JsyWorkspace } from "./workspace";

@Component({
  selector: "jsy-inspection",
  imports: [JsyButton, JsyDialog, JsyWorkspace],
  host: { class: "jsy-stack" },
  template: `
    @let subject = model();
    @let result = report();
    @let words = labels();
    @let item = current();
    @let running = subject.action?.kind === 'running';
    <div class="jsy-stack">
      <div class="jsy-cluster">
        <ng-content select="[jsyInspectionIcon]"/>
        <strong #title tabindex="-1"><bdi>{{subject.title}}</bdi> · {{subject.revision}}</strong>
        @if (subject.action; as action) {
          <button type="button" jsyButton (click)="act()">{{action.label}}</button>
        }
        @if (result?.previewLabel) {
          <button type="button" jsyButton variant="quiet" [attr.aria-disabled]="running || null"
            (click)="preview('report')">{{result?.previewLabel}}</button>
        }
      </div>
      <div class="jsy-cluster" role="status" aria-atomic="true">
        @if (result) {
          <span class="jsy-status" [class.jsy-status--positive]="result.conclusion.tone==='positive'"
            [class.jsy-status--warning]="result.conclusion.tone==='warning'"
            [class.jsy-status--negative]="result.conclusion.tone==='negative'">{{result.conclusion.label}}</span>
        }
        @if (subject.action?.message) { <span>{{subject.action?.message}}</span> }
      </div>
      @if (subject.action; as action) {
        @if (action.kind === 'running') {
          <progress class="jsy-progress" [attr.aria-label]="action.message" max="1"
            [attr.value]="action.progress ?? null"></progress>
        }
      }
    </div>
    @if (result && item) {
      <jsy-workspace [listId]="idPrefix()+'-list'" [listLabel]="words.list" [detailLabel]="words.detail"
        [widthLabel]="words.width" [resetLabel]="words.reset" [hideLabel]="words.hide" [showLabel]="words.show"
        [bounds]="bounds" [preferredSize]="size()" [collapsed]="hidden()" [focusFallback]="heading"
        (sizeChanged)="size.set($event)" (resetRequested)="size.set(36)" (collapseRequested)="hidden.set($event)">
        <div jsyWorkspaceList>
          @for (row of result.findings; track row.id; let i=$index) {
            <button type="button" #rowButton class="jsy-workspace__item"
              [attr.aria-current]="row.id === item.id || null" [attr.aria-controls]="idPrefix()+'-detail'"
              (click)="choose(i, true)">
              <strong>{{row.label}}</strong>
              <span class="jsy-status" [class.jsy-status--positive]="row.status.tone==='positive'"
                [class.jsy-status--warning]="row.status.tone==='warning'"
                [class.jsy-status--negative]="row.status.tone==='negative'">{{row.status.label}}</span>
            </button>
          }
        </div>
        <div jsyWorkspaceDetail [id]="idPrefix()+'-detail'" class="jsy-stack">
          <div class="jsy-cluster" role="status" aria-atomic="true">
            <strong tabindex="-1" #heading>{{item.label}} · {{position()+1}} / {{result.findings.length}}</strong>
            <span class="jsy-status" [class.jsy-status--positive]="item.status.tone==='positive'"
              [class.jsy-status--warning]="item.status.tone==='warning'"
              [class.jsy-status--negative]="item.status.tone==='negative'">{{item.status.label}}</span>
          </div>
          <p>{{item.detail}}</p>
          @if (item.evidence?.length) {
            <details class="jsy-disclosure" #facts [open]="expanded()" (toggle)="expanded.set(facts.open)">
              <summary>{{words.evidence}}</summary>
              <dl class="jsy-facts jsy-facts--stacked">
                @for (fact of item.evidence; track $index) {
                  <div><dt>{{fact.label}}</dt><dd><bdi>{{fact.value}}</bdi></dd></div>
                }
              </dl>
            </details>
          }
          <div class="jsy-cluster">
            @if (result.findings.length > 1) {
              <button type="button" jsyButton [attr.aria-disabled]="position()===0 || null"
                (click)="choose(position()-1)">{{words.previous}}</button>
              <button type="button" jsyButton [attr.aria-disabled]="position()===result.findings.length-1 || null"
                (click)="choose(position()+1)">{{words.next}}</button>
            }
            @if (item.help) {
              <button type="button" jsyButton variant="quiet" aria-haspopup="dialog"
                (click)="help.set(true)">{{words.help}}</button>
            }
            <button type="button" jsyButton variant="quiet" (click)="back()">{{words.back}}</button>
          </div>
          @if (item.previewLabel || item.evidencePreviewLabel) {
            <div class="jsy-cluster">
              @if (item.previewLabel) {
                <button type="button" jsyButton [attr.aria-disabled]="running || null"
                  (click)="preview('finding')">{{item.previewLabel}}</button>
              }
              @if (item.evidencePreviewLabel) {
                <button type="button" jsyButton [attr.aria-disabled]="running || null"
                  (click)="preview('evidence')">{{item.evidencePreviewLabel}}</button>
              }
            </div>
          }
        </div>
      </jsy-workspace>
    } @else if (result) {
      <p>{{words.empty}}</p>
    }
    <dialog jsyDialog #explain="jsyDialog" class="jsy-dialog--scroll"
      [titleId]="idPrefix()+'-help'" [opened]="help()" [returnTarget]="title"
      (closeRequested)="help.set(false)">
      <header class="jsy-dialog__header">
        <h3 class="jsy-dialog__title" [id]="idPrefix()+'-help'">{{words.help}} · {{item?.label}}</h3>
      </header>
      <div class="jsy-dialog__body"><p>{{item?.help}}</p></div>
      <footer class="jsy-dialog__footer">
        <button type="button" jsyButton (click)="explain.requestClose()">{{words.close}}</button>
      </footer>
    </dialog>
  `,
})
export class JsyInspection implements OnChanges {
  readonly idPrefix = input.required<string>();
  readonly snapshot = input.required<JsyInspectionSnapshot>();
  readonly labels = input.required<JsyInspectionLabels>();
  readonly findingRequested = output<JsyInspectionSelection>();
  readonly recheckRequested = output<{
    documentId: string;
    revision: string;
    attemptId: string | null;
  }>();
  readonly cancelRequested = output<JsyInspectionKey>();
  readonly previewRequested = output<JsyInspectionPreview>();

  protected readonly model = computed(() => inspectSnapshot(this.snapshot()));
  protected readonly report = computed(() => this.model().report);
  private readonly selected = linkedSignal({ source: this.report, computation: retainFinding });
  protected readonly position = computed(() => {
    const id = this.selected();
    return this.report()?.findings.findIndex((item) => item.id === id) ?? -1;
  });
  protected readonly current = computed(() => this.report()?.findings[this.position()]);
  private readonly context = computed(() =>
    JSON.stringify([this.model().documentId, this.model().revision]),
  );
  protected readonly hidden = linkedSignal({ source: this.context, computation: () => false });
  protected readonly bounds = { min: 28, max: 54 };
  protected readonly size = signal(36);
  protected readonly expanded = linkedSignal({ source: this.current, computation: () => false });
  protected readonly help = linkedSignal({ source: this.current, computation: () => false });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>("title");
  private readonly heading = viewChild<ElementRef<HTMLElement>>("heading");
  private readonly rows = viewChildren<ElementRef<HTMLButtonElement>>("rowButton");

  ngOnChanges() {
    const root = this.host.nativeElement;
    const before = root.ownerDocument.activeElement;
    if (!before || !root.contains(before)) return;
    afterNextRender(
      () => {
        if (!before.isConnected && root.ownerDocument.activeElement === root.ownerDocument.body)
          (this.heading() ?? this.title()).nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  protected choose(index: number, fromList = false) {
    const report = this.report();
    const item = report?.findings[index];
    if (!report || !item) return;
    this.selected.set(item.id);
    if (fromList)
      afterNextRender(
        () => {
          if (this.report() === report && this.selected() === item.id)
            this.heading()?.nativeElement.focus();
        },
        { injector: this.injector },
      );
    this.findingRequested.emit({ ...inspectionKey(report), findingId: item.id });
  }

  protected back() {
    this.hidden.set(false);
    afterNextRender(() => this.rows()[this.position()]?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected act() {
    const { documentId, revision, action, report } = this.model();
    if (action?.kind === "running")
      this.cancelRequested.emit({ documentId, revision, attemptId: action.attemptId });
    if (action?.kind === "check")
      this.recheckRequested.emit({ documentId, revision, attemptId: report?.attemptId ?? null });
  }

  protected preview(scope: JsyInspectionPreview["scope"]) {
    const request = inspectionPreview(this.model(), this.selected(), scope);
    if (request) this.previewRequested.emit(request);
  }
}
