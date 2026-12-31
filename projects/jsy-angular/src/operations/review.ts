import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  type OnChanges,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { JsyButton, type JsyButtonVariant } from "../button";
import { JsyDialog, JsyDialogTitle } from "../dialog";
import { injectDrawNow } from "../draw-now";
import { JsyField, JsyFieldControl } from "../forms/field";
import { uniqueId } from "../ids";
import { injectLabels, type JsyReviewLabels } from "../labels";
import {
  allowed,
  expired,
  type JsyReviewAttempt,
  type JsyReviewSnapshot,
  reservedReview,
  sameReview,
} from "./review-state";

/**
 * Shows a change with its consequences before it happens. What someone approves is exactly what
 * was on show: when the facts change, the dialog says so and asks to start again.
 */
@Component({
  selector: "jsy-review",
  imports: [JsyButton, JsyDialog, JsyDialogTitle, JsyField, JsyFieldControl],
  template: `
    <div class="jsy-cluster">
      <button #trigger type="button" jsyButton [variant]="openVariant()"
        [attr.aria-haspopup]="attempt() ? null : 'dialog'" [attr.aria-disabled]="unavailable() ? 'true' : null"
        [attr.aria-label]="about() ? action() + ': ' + about() : null" (click)="activate()">{{ action() }}</button>
      <span role="status" [class.jsy-sr-only]="!attempt()?.message">{{ attempt()?.message }}</span>
    </div>
    <dialog jsyDialog class="jsy-dialog--scroll" [opened]="!!opened()"
      [initialFocus]="heading" [returnTarget]="trigger"
      (closeRequested)="cancel()">
      <header class="jsy-dialog__header">
        <h3 #heading jsyDialogTitle tabindex="-1" [attr.aria-level]="headingLevel()">{{ words().title }}</h3>
      </header>
      <form class="jsy-dialog__body jsy-stack" [id]="formId" (submit)="confirm($event)">
        @if (opened(); as review) {
          <div>
            <strong>{{ review.scope ? review.target + " · " + review.scope : review.target }}</strong>
            @if (facts(); as facts) { <div><small>{{ facts }}</small></div> }
          </div>
          <div class="jsy-comparison">
            @for (change of review.changes; track $index) {
              <div class="jsy-comparison__row">
                <strong class="jsy-comparison__field">{{ change.label }}</strong>
                <dl class="jsy-comparison__values jsy-comparison__values--pair" [attr.aria-label]="change.label">
                  <div><dt>{{ words().current }}</dt><dd>{{ change.current }}</dd></div>
                  <div><dt>{{ words().proposed }}</dt><dd>{{ change.proposed }}</dd></div>
                </dl>
              </div>
            }
          </div>
          @if (review.consequences?.length) {
            <ul class="jsy-dependencies__children">
              @for (line of review.consequences; track $index) { <li>{{ line }}</li> }
            </ul>
          }
          @if (problems().length) {
            <div #warning tabindex="-1" class="jsy-notice jsy-notice--warning" role="alert">
              <div class="jsy-notice__content">
                @for (problem of problems(); track $index) { <div>{{ problem }}</div> }
              </div>
            </div>
          } @else if (review.phrase !== undefined) {
            <jsy-field [label]="words().type(review.phrase)">
              <input #phrase jsyFieldControl class="jsy-text-input" autocomplete="off" spellcheck="false"
                required [value]="text()" (input)="text.set(phrase.value)">
            </jsy-field>
          }
        }
        <ng-content select="[jsyReviewOptions]"/>
      </form>
      <footer class="jsy-dialog__footer">
        <button jsyButton type="button" (click)="cancel()">{{ words().cancel }}</button>
        <button jsyButton type="submit" [attr.form]="formId" [variant]="confirmVariant()"
          [disabled]="!ready()">{{ words().confirm }}</button>
      </footer>
    </dialog>
  `,
})
export class JsyReview implements OnChanges {
  readonly snapshot = input.required<JsyReviewSnapshot>();
  /** The level of the title in the outline of the page. */
  readonly headingLevel = input(3, { transform: numberAttribute });
  readonly labels = input<Partial<JsyReviewLabels>>({});
  protected readonly words = injectLabels(
    "review",
    {
      open: "Review the change",
      title: "Review the change",
      cancel: "Cancel",
      confirm: "Confirm",
      inspect: "Check the result",
      current: "Now",
      proposed: "After",
      stale: "The facts changed while this was open. Close it and review again.",
      denied: "You are not allowed to make this change.",
      expired: "This review is too old. Close it and review again.",
      type: (phrase) => `Type ${phrase} to continue`,
    },
    this.labels,
  );
  /** Set it while the approved change runs. Back to null, the review can be opened again. */
  readonly attempt = input<JsyReviewAttempt | null>(null);
  /** The button that opens the review. Use quiet in a list, where every row has one. */
  readonly openVariant = input<JsyButtonVariant>("primary");
  /** Which row of a list the button belongs to, for a screen reader. The button says it after its words. */
  readonly about = input("");
  readonly confirmVariant = input<"primary" | "negative">("primary");
  /** The approved reviewId. The host checks it again before it acts. */
  readonly confirmRequested = output<number>();
  readonly cancelRequested = output<void>();
  /** The attemptId whose result nobody knows yet. */
  readonly inspectRequested = output<string>();

  protected readonly formId = uniqueId("review");
  protected readonly action = computed(() =>
    this.attempt() ? this.words().inspect : this.words().open,
  );

  protected readonly opened = signal<JsyReviewSnapshot | null>(null);
  protected readonly text = signal("");
  private readonly invalid = signal<"expired" | "stale" | null>(null);
  private readonly sent = linkedSignal<string | null, number>({
    source: () => this.attempt()?.attemptId ?? null,
    computation: reservedReview,
  });
  private readonly inspecting = signal<string | null>(null);
  private readonly warning = viewChild<ElementRef<HTMLElement>>("warning");
  private readonly drawNow = injectDrawNow();
  private timer?: ReturnType<typeof setTimeout>;

  protected readonly unavailable = computed(() => {
    // Read it on every path. A signal nobody reads would miss that an attempt came and went.
    const sent = this.sent();
    const attempt = this.attempt();
    if (attempt) return attempt.kind !== "unknown" || this.inspecting() === attempt.attemptId;
    const id = this.snapshot().reviewId;
    return !Number.isSafeInteger(id) || id <= sent;
  });
  protected readonly facts = computed(() => {
    const { actor, revision } = this.opened() ?? {};
    return [actor, revision].filter(Boolean).join(" · ");
  });
  protected readonly problems = computed(() => {
    const review = this.opened();
    if (!review) return [];
    const reason = this.invalid();
    if (reason) return [this.words()[reason]];
    return [...(allowed(review) ? [] : [this.words().denied]), ...(review.blockers ?? [])];
  });
  protected readonly ready = computed(() => {
    const review = this.opened();
    return (
      !!review &&
      !this.attempt() &&
      !this.unavailable() &&
      !this.problems().length &&
      (review.phrase === undefined || (!!review.phrase.trim() && this.text() === review.phrase))
    );
  });

  constructor() {
    // Removing a focused field can leave focus on the document behind the modal.
    afterRenderEffect(() => {
      const notice = this.warning()?.nativeElement;
      if (notice && notice.ownerDocument.activeElement === notice.ownerDocument.body)
        notice.focus();
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  ngOnChanges() {
    const attempt = this.attempt();
    if (attempt?.kind !== "unknown" || attempt.attemptId !== this.inspecting())
      this.inspecting.set(null);
    const review = this.opened();
    if (review && (attempt || !sameReview(review, this.snapshot()))) this.invalidate("stale");
  }

  protected activate() {
    // The facts can have changed a moment ago. What opens has to be what is true now.
    this.drawNow();
    if (this.opened() || this.unavailable()) return;
    const attempt = this.attempt();
    if (attempt) {
      this.inspecting.set(attempt.attemptId);
      this.inspectRequested.emit(attempt.attemptId);
      return;
    }
    const review = this.snapshot();
    this.opened.set(review);
    this.checkDeadline(review);
  }

  private checkDeadline(review: JsyReviewSnapshot) {
    if (this.opened() !== review || review.expiresAt === undefined) return;
    const now = Date.now();
    if (expired(review, now)) this.invalidate("expired");
    else
      this.timer = setTimeout(
        () => this.checkDeadline(review),
        Math.min(2147483647, review.expiresAt - now),
      );
  }

  private invalidate(reason: "stale" | "expired") {
    clearTimeout(this.timer);
    this.text.set("");
    this.invalid.set(reason);
  }

  protected confirm(event: Event) {
    event.preventDefault();
    this.drawNow();
    const review = this.opened();
    if (!review || !this.ready()) return;
    if (!sameReview(review, this.snapshot())) return this.invalidate("stale");
    if (expired(review, Date.now())) return this.invalidate("expired");
    // Reserve the ID before notifying a host that may respond after another render.
    this.sent.set(review.reviewId);
    this.close();
    this.confirmRequested.emit(review.reviewId);
  }
  protected cancel() {
    if (!this.opened()) return;
    this.close();
    this.cancelRequested.emit();
  }
  private close() {
    clearTimeout(this.timer);
    this.opened.set(null);
    this.text.set("");
    this.invalid.set(null);
  }
}
