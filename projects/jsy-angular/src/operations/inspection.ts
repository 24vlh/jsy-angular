import {
  afterNextRender,
  booleanAttribute,
  Component,
  computed,
  ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  type OnChanges,
  output,
  signal,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyListDetails } from "../data/list-details";
import { JsyDialog, JsyDialogTitle } from "../dialog";
import { uniqueId } from "../ids";
import { injectLabels, type JsyInspectionLabels } from "../labels";
import { tellDeveloper } from "../problem";
import {
  inspectionKey,
  inspectionPreview,
  inspectionProgress,
  type JsyInspectionKey,
  type JsyInspectionPreview,
  type JsyInspectionSelection,
  type JsyInspectionSnapshot,
  readInspection,
  retainFinding,
} from "./inspection-state";
import { statusClass } from "./status";

/** The findings about one document or device, one at a time, with the evidence for each. */
@Component({
  selector: "jsy-inspection",
  imports: [JsyButton, JsyDialog, JsyDialogTitle, JsyListDetails],
  host: { class: "jsy-stack" },
  template: `
    @let subject = snapshot();
    @let result = report();
    @let text = words();
    @let item = current();
    @let running = busy();
    <div class="jsy-stack">
      <div class="jsy-cluster">
        <ng-content select="[jsyInspectionIcon]"/>
        <strong #title tabindex="-1"><bdi>{{subject.title}}</bdi> · {{subject.revision}}</strong>
        @if (subject.action; as action) {
          <button type="button" jsyButton (click)="act()">{{action.label}}</button>
        }
        @if (result?.previewLabel) {
          <button type="button" jsyButton variant="quiet" [softDisabled]="running || null"
            (click)="preview('report')">{{result?.previewLabel}}</button>
        }
      </div>
      <div class="jsy-cluster" role="status" aria-atomic="true">
        @if (result) {
          <span [class]="statusClass(result.conclusion.tone)">{{result.conclusion.label}}</span>
        }
        @if (remark(); as remark) { <span>{{remark}}</span> }
      </div>
      @if (subject.action; as action) {
        @if (action.kind === 'running') {
          <progress class="jsy-progress" [attr.aria-label]="action.message" max="1"
            [attr.value]="inspectionProgress(action.progress)"></progress>
        }
      }
    </div>
    @if (result && item) {
      <jsy-list-details [listLabel]="text.list" [detailLabel]="text.detail" [detailId]="detailId" [widths]="widths"
        hideable [exact]="exact()" [keepAs]="keepAs()" [(listHidden)]="listHidden">
        <ul class="jsy-collection">
          @for (row of result.findings; track row.id; let i=$index) {
            <li class="jsy-collection__row">
              <button type="button" #rowButton class="jsy-collection__item"
                [attr.aria-current]="row.id === item.id || null" [attr.aria-controls]="detailId"
                (click)="choose(i, true)">
                <span>{{row.label}}</span>
                <span [class]="statusClass(row.status.tone)">{{row.status.label}}</span>
              </button>
            </li>
          }
        </ul>
        <ng-container ngProjectAs="[jsyDetail]">
            <div class="jsy-cluster" role="status" aria-atomic="true">
              <strong tabindex="-1" #heading>{{item.label}} · {{position()+1}} / {{result.findings.length}}</strong>
              <span [class]="statusClass(item.status.tone)">{{item.status.label}}</span>
            </div>
            <p>{{item.detail}}</p>
            @if (item.evidence?.length) {
              <details class="jsy-disclosure" #facts [open]="expanded()" (toggle)="expanded.set(facts.open)">
                <summary>{{text.evidence}}</summary>
                <dl class="jsy-facts jsy-facts--stacked">
                  @for (fact of item.evidence; track $index) {
                    <div><dt>{{fact.label}}</dt><dd><bdi>{{fact.value}}</bdi></dd></div>
                  }
                </dl>
              </details>
            }
            <div class="jsy-cluster">
              @if (result.findings.length > 1) {
                <button type="button" jsyButton [softDisabled]="position()===0 || null"
                  (click)="choose(position()-1)">{{text.previous}}</button>
                <button type="button" jsyButton [softDisabled]="position()===result.findings.length-1 || null"
                  (click)="choose(position()+1)">{{text.next}}</button>
              }
              @if (item.help) {
                <button type="button" jsyButton variant="quiet" aria-haspopup="dialog"
                  (click)="help.set(true)">{{text.help}}</button>
              }
              <button type="button" jsyButton variant="quiet" (click)="back()">{{text.back}}</button>
            </div>
            @if (item.previewLabel || item.evidencePreviewLabel) {
              <div class="jsy-cluster">
                @if (item.previewLabel) {
                  <button type="button" jsyButton [softDisabled]="running || null"
                    (click)="preview('finding')">{{item.previewLabel}}</button>
                }
                @if (item.evidencePreviewLabel) {
                  <button type="button" jsyButton [softDisabled]="running || null"
                    (click)="preview('evidence')">{{item.evidencePreviewLabel}}</button>
                }
              </div>
            }
        </ng-container>
      </jsy-list-details>
    } @else if (result) {
      <p>{{text.empty}}</p>
    }
    <dialog jsyDialog #explain="jsyDialog" class="jsy-dialog--scroll" [(opened)]="help" [returnTarget]="title">
      <header class="jsy-dialog__header">
        <h3 jsyDialogTitle [attr.aria-level]="headingLevel()">{{text.help}} · {{item?.label}}</h3>
      </header>
      <div class="jsy-dialog__body"><p>{{item?.help}}</p></div>
      <footer class="jsy-dialog__footer">
        <button type="button" jsyButton (click)="explain.requestClose()">{{text.close}}</button>
      </footer>
    </dialog>
  `,
})
export class JsyInspection implements OnChanges {
  protected readonly statusClass = statusClass;
  protected readonly inspectionProgress = inspectionProgress;
  readonly snapshot = input.required<JsyInspectionSnapshot>();
  /** The level of the title of the explanation in the outline of the page. */
  readonly headingLevel = input(3, { transform: numberAttribute });
  /** Show the width of the list as a number with a slider. */
  readonly exact = input(false, { transform: booleanAttribute });
  /** Keep the width that a person gave the list under this name. */
  readonly keepAs = input<string | null>(null);
  readonly labels = input<Partial<JsyInspectionLabels>>({});
  protected readonly words = injectLabels(
    "inspection",
    {
      list: "Findings",
      detail: "Finding",
      back: "Back to the list",
      previous: "Previous",
      next: "Next",
      empty: "No findings",
      missing: "No report yet",
      foreign: "The report that came is about another version",
      unexplained: "The reason is unknown",
      evidence: "Evidence",
      help: "What does this mean?",
      close: "Close",
    },
    this.labels,
  );
  readonly findingRequested = output<JsyInspectionSelection>();
  readonly recheckRequested = output<{
    documentId: string;
    revision: string;
    attemptId: string | null;
  }>();
  readonly cancelRequested = output<JsyInspectionKey>();
  readonly previewRequested = output<JsyInspectionPreview>();

  protected readonly detailId = uniqueId("inspection");
  protected readonly widths = { min: 28, max: 54, usual: 36 };
  protected readonly listHidden = signal(false);
  private readonly reading = computed(() => {
    const reading = readInspection(this.snapshot());
    if (reading.problem) tellDeveloper(`JSY inspection: ${reading.problem}`);
    return reading;
  });
  protected readonly report = computed(() => this.reading().report);
  /** What stands beside the conclusion. No report and a clean one must never look alike. */
  protected readonly remark = computed(() => {
    const { action, reason, title } = this.snapshot();
    const message = action?.message?.trim();
    if (this.report()) return message || null;
    const words = this.words();
    const known = reason?.trim() || (this.reading().foreign ? words.foreign : null);
    if (!known && !message)
      tellDeveloper(`JSY inspection: "${title}" has no report and no reason. Give it with reason.`);
    return [message || words.missing, known ?? (message ? null : words.unexplained)]
      .filter(Boolean)
      .join(" · ");
  });
  protected readonly busy = computed(() => this.snapshot().action?.kind === "running");
  private readonly selected = linkedSignal({ source: this.report, computation: retainFinding });
  protected readonly position = computed(() => {
    const id = this.selected();
    return this.report()?.findings.findIndex((item) => item.id === id) ?? -1;
  });
  protected readonly current = computed(() => this.report()?.findings[this.position()]);
  // A new report about the same finding leaves its evidence open.
  private readonly place = computed(() => {
    const { documentId, revision } = this.snapshot();
    return JSON.stringify([documentId, revision, this.selected()]);
  });
  protected readonly expanded = linkedSignal({ source: this.place, computation: () => false });
  protected readonly help = linkedSignal({ source: this.place, computation: () => false });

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
    this.listHidden.set(false);
    afterNextRender(() => this.rows()[this.position()]?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected act() {
    const { documentId, revision, action } = this.snapshot();
    if (action?.kind === "running")
      this.cancelRequested.emit({ documentId, revision, attemptId: action.attemptId });
    if (action?.kind === "check")
      this.recheckRequested.emit({
        documentId,
        revision,
        attemptId: this.report()?.attemptId ?? null,
      });
  }

  protected preview(scope: JsyInspectionPreview["scope"]) {
    const request = inspectionPreview(this.report(), this.selected(), scope);
    if (request && !this.busy()) this.previewRequested.emit(request);
  }
}
