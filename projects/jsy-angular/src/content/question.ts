import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  type InputSignal,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import {
  answerFeedback,
  type JsyAnswerMark,
  type JsyAnswerRequest,
  type JsyQuestionItem,
  optionIds,
} from "./question-state";

export type JsyQuestionLabels = Readonly<
  Record<JsyAnswerMark | "instruction" | "check" | "checking" | "reset" | "unavailable", string>
>;

type RevealMode = "instant" | "flip";

interface Attempt {
  readonly values: readonly string[];
  readonly pending?: boolean;
  readonly feedback?: ReturnType<typeof answerFeedback>;
}

@Component({
  selector: "jsy-question",
  imports: [JsyButton],
  host: { class: "jsy-question" },
  template: `
    <div #card class="jsy-answer-card jsy-answer-card--pick jsy-question__body"
      [class.jsy-answer-card--flipping]="turn() !== null">
      <fieldset class="jsy-choices">
        <legend class="jsy-question__prompt">{{ question().prompt }}</legend>
        <ng-content select="[jsyQuestionDiagram]" />
        <div class="jsy-question__options">
          @for (option of question().options; track option.id) {
            @let mark = feedback()?.marks.get(option.id);
            <label class="jsy-question__option jsy-choice jsy-choice--card"
              [class.jsy-question__option--correct]="mark === 'correct'"
              [class.jsy-question__option--incorrect]="mark === 'incorrect'"
              [class.jsy-question__option--missed]="mark === 'missed'">
              <input #choice [type]="question().multiple ? 'checkbox' : 'radio'"
                [class.jsy-checkbox]="question().multiple" [class.jsy-radio]="!question().multiple"
                [name]="name()" [value]="option.id" autocomplete="off"
                [checked]="attempt().values.includes(option.id)"
                (change)="choose(option.id, choice.checked)">
              <span>{{ option.label }}<small class="jsy-question__result" [hidden]="!mark">{{ mark ? labels()[mark] : '' }}</small></span>
            </label>
          }
        </div>
      </fieldset>
      <div class="jsy-cluster">
        <span role="status" aria-atomic="true">{{ message() }}</span>
        @if (question().multiple) {
          <button type="button" jsyButton variant="primary"
            [disabled]="!attempt().values.length" [attr.aria-disabled]="attempt().pending || turn() ? true : null"
            (click)="!attempt().pending && !turn() && submit(attempt().values)">{{ labels().check }}</button>
        }
        <button type="button" jsyButton variant="quiet" [disabled]="!attempt().values.length"
          (click)="reset()">{{ labels().reset }}</button>
      </div>
    </div>
  `,
})
export class JsyQuestion {
  readonly question = input.required<JsyQuestionItem>();
  readonly name = input.required<string>();
  readonly labels: InputSignal<JsyQuestionLabels> = input.required<JsyQuestionLabels>();
  readonly revealMode: InputSignal<RevealMode> = input<RevealMode>("instant");
  readonly reducedMotion = input(false);
  readonly answerRequested = output<JsyAnswerRequest>();
  readonly resetRequested = output<string>();

  private readonly destroy = inject(DestroyRef);
  private readonly card = viewChild.required<ElementRef<HTMLElement>>("card");
  private readonly choices = viewChildren<ElementRef<HTMLInputElement>>("choice");
  private readonly ids = computed(() => optionIds(this.question()));
  protected readonly attempt = linkedSignal<Attempt>(() => {
    this.ids();
    return { values: [] };
  });
  protected readonly turn = linkedSignal<object | null>(() => {
    this.question();
    this.revealMode();
    this.reducedMotion();
    return null;
  });
  protected readonly feedback = computed(() => (this.turn() ? undefined : this.attempt().feedback));
  protected readonly message = computed(() => {
    if (this.attempt().pending || this.turn()) return this.labels().checking;
    const result = this.feedback();
    if (result === null) return this.labels().unavailable;
    return result?.message ?? this.labels().instruction;
  });

  constructor() {
    // The stylesheet decides whether a turn exists and how long it takes.
    afterRenderEffect(() => {
      const current = this.turn();
      if (!current) return;
      const animation = this.card()
        .nativeElement.getAnimations?.()
        .find((item) => "animationName" in item && item.animationName === "jsy-answer-flip");
      const finish = () => {
        if (!this.destroy.destroyed && this.turn() === current) this.turn.set(null);
      };
      if (animation) void animation.finished.then(finish, finish);
      else finish();
    });
    afterRenderEffect((onCleanup) => {
      const form = this.choices()[0]?.nativeElement.form;
      if (!form) return;
      const clear = (event: Event) =>
        queueMicrotask(() => {
          if (!event.defaultPrevented && !this.destroy.destroyed) this.clear();
        });
      form.addEventListener("reset", clear);
      onCleanup(() => form.removeEventListener("reset", clear));
    });
  }

  protected choose(id: string, checked: boolean) {
    if (!this.question().multiple) {
      this.submit([id]);
      return;
    }
    const previous = this.attempt().values;
    this.turn.set(null);
    this.attempt.set({
      values: this.ids().filter((key) => (key === id ? checked : previous.includes(key))),
    });
  }

  protected submit(values: readonly string[]) {
    const current: Attempt = { values: Object.freeze([...values]), pending: true };
    this.attempt.set(current);
    if (this.revealMode() === "flip" && !this.reducedMotion() && !this.turn()) this.turn.set({});
    this.answerRequested.emit({
      questionId: this.question().id,
      values: current.values,
      complete: (result) => {
        // Even a second try with identical values is a separate attempt.
        if (this.destroy.destroyed || this.attempt() !== current) return;
        this.attempt.set({ values: current.values, feedback: answerFeedback(this.ids(), result) });
      },
    });
  }

  protected reset() {
    this.choices()[0]?.nativeElement.focus();
    this.clear();
  }

  private clear() {
    this.turn.set(null);
    this.attempt.set({ values: [] });
    this.resetRequested.emit(this.question().id);
  }
}
