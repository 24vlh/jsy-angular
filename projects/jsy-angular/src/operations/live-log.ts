import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  linkedSignal,
  output,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import {
  type JsyLogEntry,
  type JsyLogReview,
  type JsyLogSnapshot,
  logReview,
  readLog,
} from "./log-state";

export interface JsyLogLabels {
  readonly region: string;
  readonly pause: string;
  readonly resume: string;
  readonly following: string;
  readonly paused: (newEntries: number) => string;
  readonly expired: (expiredEntries: number) => string;
  readonly empty: string;
}

export interface JsyLogSelection {
  readonly select: (entry: JsyLogEntry) => string;
  readonly review: (count: number, hidden: number) => string;
  readonly clear: string;
  readonly resumeAndClear: string;
}

/** Hold one immutable window while the application continues to supply new snapshots. */
@Component({
  selector: "jsy-live-log",
  imports: [JsyButton],
  host: { class: "jsy-stack", "(document:selectionchange)": "onSelection()" },
  template: `
    <div class="jsy-cluster">
      <button #toggle jsyButton type="button" (click)="held() ? resume() : pause()">
        {{ held() ? (checked().size && selection() ? selection()!.resumeAndClear : labels().resume) : labels().pause }}
      </button>
      <span class="jsy-status" [class.jsy-status--warning]="!!held()" [class.jsy-status--positive]="!held()">
        {{ held() ? labels().paused(latest().total - view().total) : labels().following }}
      </span>
    </div>
    <section #viewport class="jsy-log" tabindex="0" [attr.aria-label]="labels().region"
      (scroll)="onScroll()" (wheel)="onWheel($event)">
      @for (entry of visible(); track view().streamId + "/" + entry.sequence) {
        <div class="jsy-log__entry">
          <time>{{entry.time}}</time>
          @if (selection(); as options) {
            <label class="jsy-choice">
              <input class="jsy-checkbox" type="checkbox" [attr.aria-label]="options.select(entry)"
                [checked]="checked().has(entry.sequence)" (focus)="pause()" (change)="mark(entry.sequence)"/>
              <strong>{{entry.source}}</strong>
            </label>
          } @else {
            <strong>{{entry.source}}</strong>
          }
          <span>{{entry.message}}</span>
        </div>
      } @empty {
        <p>{{labels().empty}}</p>
      }
    </section>
    @if (selection(); as options) {
      <div class="jsy-cluster">
        <button jsyButton variant="primary" type="button" [disabled]="!checked().size"
          (click)="review()">{{options.review(checked().size, chosen().hidden)}}</button>
        <button jsyButton variant="quiet" type="button" [disabled]="!checked().size"
          (click)="clear(); toggle.focus()">{{options.clear}}</button>
      </div>
    }
    @if (expired()) {
      <small class="jsy-status jsy-status--warning">{{labels().expired(expired())}}</small>
    }
  `,
})
export class JsyLiveLog {
  readonly snapshot = input.required<JsyLogSnapshot>();
  readonly labels = input.required<JsyLogLabels>();
  readonly matches = input<(entry: JsyLogEntry) => boolean>(() => true);
  readonly selection = input<JsyLogSelection>();
  readonly reviewRequested = output<JsyLogReview>();

  protected readonly latest = computed(() => readLog(this.snapshot()));
  private readonly stream = computed(() => this.latest().streamId);
  protected readonly held = linkedSignal<JsyLogSnapshot | null>(() => {
    this.stream();
    return null;
  });
  protected readonly view = computed(() => this.held() ?? this.latest());
  protected readonly visible = computed(() => this.view().entries.filter(this.matches()));
  protected readonly expired = computed(() => this.latest().total - this.latest().entries.length);
  private readonly selectable = computed(() => !!this.selection());
  protected readonly checked = linkedSignal<ReadonlySet<number>>(() => {
    this.held();
    this.selectable();
    return new Set<number>();
  });
  protected readonly chosen = computed(() =>
    logReview(this.view(), this.checked(), this.visible()),
  );
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>("viewport");

  constructor() {
    // Only the viewport moves. Incoming entries never move the page or steal focus.
    afterRenderEffect(() => {
      if (this.held()) return;
      this.visible();
      const box = this.viewport().nativeElement;
      box.scrollTop = box.scrollHeight;
    });
  }

  protected pause() {
    if (!this.held()) this.held.set(this.latest());
  }

  protected resume() {
    this.held.set(null);
  }

  protected onScroll() {
    const box = this.viewport().nativeElement;
    if (box.scrollTop + box.clientHeight < box.scrollHeight - 1) this.pause();
  }

  protected onWheel(event: WheelEvent) {
    const box = this.viewport().nativeElement;
    if (event.deltaY < 0 && box.scrollHeight > box.clientHeight) this.pause();
  }

  protected onSelection() {
    if (this.held()) return;
    const box = this.viewport().nativeElement;
    const selection = box.ownerDocument.getSelection();
    if (
      selection?.rangeCount &&
      !selection.isCollapsed &&
      selection.getRangeAt(0).intersectsNode(box)
    )
      this.pause();
  }

  protected mark(sequence: number) {
    this.pause();
    const next = new Set(this.checked());
    if (next.has(sequence)) next.delete(sequence);
    else next.add(sequence);
    this.checked.set(next);
  }

  protected clear() {
    this.checked.set(new Set());
  }

  protected review() {
    const entries = this.chosen().entries;
    if (entries.length) this.reviewRequested.emit({ streamId: this.view().streamId, entries });
  }
}
