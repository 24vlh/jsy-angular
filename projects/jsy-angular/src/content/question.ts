import {
  afterRenderEffect,
  booleanAttribute,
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
import { uniqueId } from "../ids";
import { injectLabels, type JsyQuestionLabels } from "../labels";
import {
  answerFeedback,
  type JsyAnswerRequest,
  type JsyQuestionItem,
  questionKey,
  questionOptions,
} from "./question-state";

type RevealMode = "instant" | "flip";
type CheckOn = "button" | "change";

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
          @for (option of options(); track option.id) {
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
              <span>{{ option.label }}<small class="jsy-question__result" [hidden]="!mark">{{ mark ? words()[mark] : '' }}</small></span>
            </label>
          }
        </div>
      </fieldset>
      <div class="jsy-cluster">
        <span role="status" aria-atomic="true">{{ message() }}</span>
        @if (checkOn() === "button" || question().multiple) {
          <button type="button" jsyButton variant="primary"
            [softDisabled]="!attempt().values.length || attempt().pending || !!turn()"
            (click)="submit(attempt().values)">{{ words().check }}</button>
        }
        <button type="button" jsyButton variant="quiet" [softDisabled]="!attempt().values.length"
          (click)="reset()">{{ words().reset }}</button>
      </div>
    </div>
  `,
})
export class JsyQuestion {
  readonly question = input.required<JsyQuestionItem>();
  /** The name of the options in a form. */
  readonly name = input(uniqueId("question"));
  /** With "change" a choice is the answer. An arrow key then answers too. */
  readonly checkOn: InputSignal<CheckOn> = input<CheckOn>("button");
  readonly labels = input<Partial<JsyQuestionLabels>>({});
  protected readonly words = injectLabels(
    "question",
    {
      correct: "Correct",
      incorrect: "Not correct",
      missed: "Also correct",
      instruction: (multiple) =>
        multiple ? "Choose every answer that fits." : "Choose one answer.",
      check: "Check the answer",
      checking: "Checking",
      reset: "Start again",
      unavailable: "The answer could not be checked. Try again.",
    },
    this.labels,
  );
  readonly revealMode: InputSignal<RevealMode> = input<RevealMode>("instant");
  readonly reducedMotion = input(false, { transform: booleanAttribute });
  readonly answerRequested = output<JsyAnswerRequest>();
  readonly resetRequested = output<string>();

  private readonly destroy = inject(DestroyRef);
  private readonly card = viewChild.required<ElementRef<HTMLElement>>("card");
  private readonly choices = viewChildren<ElementRef<HTMLInputElement>>("choice");
  protected readonly options = computed(() => questionOptions(this.question()));
  private readonly ids = computed(() => this.options().map((option) => option.id));
  private readonly key = computed(() => questionKey(this.question()));
  protected readonly attempt = linkedSignal<Attempt>(() => {
    this.key();
    return { values: [] };
  });
  protected readonly turn = linkedSignal<object | null>(() => {
    this.key();
    this.revealMode();
    this.reducedMotion();
    return null;
  });
  protected readonly feedback = computed(() => (this.turn() ? undefined : this.attempt().feedback));
  protected readonly message = computed(() => {
    const words = this.words();
    if (this.attempt().pending || this.turn()) return words.checking;
    const result = this.feedback();
    if (result === null) return words.unavailable;
    return result?.message ?? words.instruction(!!this.question().multiple);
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
    const multiple = !!this.question().multiple;
    if (!multiple && this.checkOn() === "change") {
      this.submit([id]);
      return;
    }
    const previous = multiple ? this.attempt().values : [];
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
