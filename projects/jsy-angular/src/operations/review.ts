import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  type OnChanges,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyDialog } from "../dialog";
import { JsyField, JsyFieldControl } from "../forms/field";
import {
  expired,
  type JsyReviewAttempt,
  type JsyReviewLabels,
  type JsyReviewSnapshot,
  sameReview,
} from "./review-state";

/** The dialog holds the evidence the user opened. The host checks and submits the request. */
@Component({
  selector: "jsy-review",
  imports: [JsyButton, JsyDialog, JsyField, JsyFieldControl],
  template: `
    <div class="jsy-cluster">
      <button #trigger type="button" jsyButton variant="primary"
        [attr.aria-haspopup]="attempt() ? null : 'dialog'" [attr.aria-disabled]="unavailable() ? 'true' : null"
        (click)="activate()">{{ attempt() ? labels().inspect : labels().open }}</button>
      <span role="status">{{ attempt()?.message }}</span>
    </div>
    <dialog jsyDialog class="jsy-dialog--scroll" [opened]="!!opened()"
      [titleId]="idPrefix() + '-title'" [initialFocus]="heading" [returnTarget]="trigger"
      (closeRequested)="cancel()">
      <header class="jsy-dialog__header">
        <h3 #heading tabindex="-1" class="jsy-dialog__title" [id]="idPrefix() + '-title'">{{ labels().title }}</h3>
      </header>
      <form class="jsy-dialog__body jsy-stack" [id]="idPrefix() + '-form'" (submit)="confirm($event)">
        @if (opened(); as review) {
          <div>
            <strong>{{ review.target }} · {{ review.scope }}</strong>
            <div><small>{{ review.actor }} · {{ review.revision }}</small></div>
          </div>
          <div class="jsy-comparison">
            @for (change of review.changes; track $index) {
              <div class="jsy-comparison__row">
                <strong class="jsy-comparison__field">{{ change.label }}</strong>
                <dl class="jsy-comparison__values jsy-comparison__values--pair" [attr.aria-label]="change.label">
                  <div><dt>{{ labels().current }}</dt><dd>{{ change.current }}</dd></div>
                  <div><dt>{{ labels().proposed }}</dt><dd>{{ change.proposed }}</dd></div>
                </dl>
              </div>
            }
          </div>
          @if (review.consequences.length) {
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
            <jsy-field [controlId]="idPrefix() + '-phrase'" [label]="labels().type(review.phrase)">
              <input #phrase jsyFieldControl class="jsy-text-input" autocomplete="off" spellcheck="false"
                required [value]="text()" (input)="text.set(phrase.value)">
            </jsy-field>
          }
        }
        <ng-content select="[jsyReviewOptions]"/>
      </form>
      <footer class="jsy-dialog__footer">
        <button jsyButton type="button" (click)="cancel()">{{ labels().cancel }}</button>
        <button jsyButton type="submit" [attr.form]="idPrefix() + '-form'" [variant]="confirmVariant()"
          [disabled]="!ready()">{{ labels().confirm }}</button>
      </footer>
    </dialog>
  `,
})
export class JsyReview implements OnChanges {
  readonly idPrefix = input.required<string>();
  readonly snapshot = input.required<JsyReviewSnapshot>();
  readonly labels = input.required<JsyReviewLabels>();
  readonly attempt = input<JsyReviewAttempt | null>(null);
  readonly confirmVariant = input<"primary" | "negative">("primary");
  readonly confirmRequested = output<number>();
  readonly cancelRequested = output<void>();
  readonly inspectRequested = output<string>();

  protected readonly opened = signal<JsyReviewSnapshot | null>(null);
  protected readonly text = signal("");
  private readonly invalid = signal<"expired" | "stale" | null>(null);
  private readonly sent = signal(-1);
  private readonly inspecting = signal<string | null>(null);
  private readonly warning = viewChild<ElementRef<HTMLElement>>("warning");
  private timer?: ReturnType<typeof setTimeout>;

  protected readonly unavailable = computed(() => {
    const attempt = this.attempt();
    if (attempt) return attempt.kind !== "unknown" || this.inspecting() === attempt.attemptId;
    const id = this.snapshot().reviewId;
    return !Number.isSafeInteger(id) || id <= this.sent();
  });
  protected readonly problems = computed(() => {
    const review = this.opened();
    if (!review) return [];
    const reason = this.invalid();
    if (reason) return [this.labels()[reason]];
    return review.allowed ? review.blockers : [this.labels().denied, ...review.blockers];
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
