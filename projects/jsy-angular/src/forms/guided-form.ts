import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  contentChildren,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from "@angular/core";
import { injectDrawNow } from "../draw-now";
import { SafariFocus } from "../safari-focus";

/** Return this exact request to finishReview when the host's check completes. */
export interface JsyReviewRequest {
  readonly stepId: string;
  readonly revision: number;
}

/** Keep each step's controls mounted when navigating between steps. */
@Directive({
  selector: "section[jsyFormStep]",
  host: { "[hidden]": "form.currentId() !== id()" },
})
export class JsyFormStep {
  readonly id = input.required<string>({ alias: "jsyFormStep" });
  readonly stepLabel = input.required<string>();
  protected readonly form = inject(JsyGuidedForm);
  private readonly section = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  focus(invalid: boolean) {
    untracked(() => {
      if (invalid) {
        const errors = this.section.querySelectorAll<HTMLElement>(
          '[aria-invalid="true"], input:invalid, select:invalid, textarea:invalid',
        );
        for (const field of errors) {
          if (field.matches(":disabled") || field.closest("[hidden], [inert]")) continue;
          field.focus();
          if (field.ownerDocument.activeElement === field) return;
        }
      }
      const heading = this.section.querySelector<HTMLElement>("h1,h2,h3,h4,h5,h6,[role=heading]");
      if (heading && !heading.hasAttribute("tabindex")) heading.tabIndex = -1;
      heading?.focus();
    });
  }
}

/** Hosts own the draft, permitted branches and acceptance of every navigation request. */
@Component({
  selector: "form[jsyGuidedForm]",
  exportAs: "jsyGuidedForm",
  host: { class: "jsy-stack", novalidate: "" },
  template: `
    <ol class="jsy-steps" [class.jsy-steps--compact]="compactSteps()" [attr.aria-label]="progressLabel()">
      @for (step of steps(); track step.id(); let i = $index) {
        <li [attr.aria-current]="currentId() === step.id() ? 'step' : null">
          <span class="jsy-steps__number" aria-hidden="true">{{ i + 1 }}</span>{{ step.stepLabel() }}
        </li>
      }
    </ol>
    <ng-content/>
  `,
})
export class JsyGuidedForm {
  readonly compactSteps = input(false, { transform: booleanAttribute });
  readonly progressLabel = input.required<string>();
  readonly currentId = input.required<string>();
  readonly revision = input(0);
  /** Null allows every step. */
  readonly allowedSteps = input<readonly string[] | null>(null);
  readonly canReview = input(false, { transform: booleanAttribute });
  /** Asks for another step. Use [(currentId)] when every request is fine. */
  readonly currentIdChange = output<string>();
  readonly reviewRequested = output<JsyReviewRequest>();
  readonly cancelRequested = output<void>();

  protected readonly steps = contentChildren(JsyFormStep);
  private readonly form = inject<ElementRef<HTMLFormElement>>(ElementRef).nativeElement;
  private readonly destroy = inject(DestroyRef);
  private readonly drawNow = injectDrawNow();
  private readonly invalidAttempt = signal(0);
  private readonly request = linkedSignal<JsyReviewRequest | null>(() => {
    this.currentId();
    this.revision();
    this.canReview();
    this.steps();
    return null;
  });
  readonly pending = computed(() => this.request() !== null);

  constructor() {
    inject(SafariFocus);
    let lastStep: JsyFormStep | undefined;
    let lastAttempt = 0;
    afterRenderEffect(() => {
      const step = this.current();
      const attempt = this.invalidAttempt();
      const invalid = attempt !== lastAttempt;
      const moved = lastStep && step !== lastStep;
      lastStep = step;
      lastAttempt = attempt;
      if (!step || (!moved && !invalid)) return;
      // A late reply must not take focus back from another task.
      const doc = this.form.ownerDocument;
      if (doc.activeElement === doc.body || this.form.contains(doc.activeElement)) {
        step.focus(invalid);
      }
    });
  }

  private current() {
    return this.steps().find((step) => step.id() === this.currentId());
  }

  requestStep(id: string) {
    untracked(() => {
      if (!this.current() || id === this.currentId()) return;
      if (this.allowedSteps()?.includes(id) === false) return;
      if (!this.steps().some((step) => step.id() === id)) return;
      this.request.set(null);
      this.currentIdChange.emit(id);
    });
  }

  requestReview() {
    untracked(() => {
      // Enter right after the last letter asks for a check of that letter too.
      this.drawNow();
      if (!this.current() || !this.canReview() || this.pending()) return;
      const request = { stepId: this.currentId(), revision: this.revision() };
      this.request.set(request);
      this.reviewRequested.emit(request);
    });
  }

  // Identity distinguishes retries of the same draft. A reply is consumable once.
  finishReview(request: JsyReviewRequest): boolean {
    return untracked(() => {
      if (this.destroy.destroyed || this.request() !== request) return false;
      this.request.set(null);
      return true;
    });
  }

  cancel() {
    untracked(() => {
      if (!this.pending()) return;
      this.request.set(null);
      this.cancelRequested.emit();
    });
  }

  /** Call after setting errors and selecting their first applicable step. */
  focusError() {
    this.invalidAttempt.update((n) => n + 1);
  }
}
