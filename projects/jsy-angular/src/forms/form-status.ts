import { DOCUMENT } from "@angular/common";
import {
  booleanAttribute,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  LOCALE_ID,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsyFieldLabels, type JsyFormSessionLabels } from "../labels";
import { JsyTime } from "../time";
import { ENGLISH_FIELD_WORDS } from "./field";
import { errorText, type JsyFieldError } from "./field-state";
import { FORM_SESSION_WORDS, type JsyFormSession } from "./form-session";

/** One problem in a form and the way to its field. Signal Forms gives these from errorSummary(). */
export interface JsyFormProblem extends JsyFieldError {
  /** The ID of the control. Not needed for an error from Signal Forms. */
  readonly controlId?: string;
  /** Not needed either. The label of the control stands in. */
  readonly label?: string;
  readonly fieldTree?: () => {
    focusBoundControl(options?: FocusOptions): void;
    formFieldBindings?(): readonly { readonly element: HTMLElement }[];
  };
}

/** The words beside a control, without the small text that belongs to them. */
function wordsBeside(element: HTMLElement | null | undefined) {
  const label = (element as HTMLInputElement | null | undefined)?.labels?.[0];
  const text = (label ?? element?.querySelector("label, legend"))?.firstChild?.textContent;
  return text?.trim() || element?.ariaLabel;
}

/** All problems of a form with a link to each field. Call focus() after a failed send. */
@Component({
  selector: "jsy-form-problems",
  template: `
    <div #box tabindex="-1" role="group" [attr.aria-label]="title()" [hidden]="!problems().length">
      @if (problems().length) {
        <div class="jsy-notice jsy-notice--error">
          <div class="jsy-notice__content">
            <strong class="jsy-notice__title">{{ title() }}</strong>
            <ul>
              @for (problem of problems(); track $index) {
                <li><button type="button" class="jsy-link" (click)="go(problem)">{{ text(problem) }}</button></li>
              }
            </ul>
          </div>
        </div>
      }
    </div>
  `,
})
export class JsyFormProblems {
  readonly problems = input.required<readonly JsyFormProblem[]>();
  readonly labels = input<Partial<JsyFormSessionLabels>>({});
  readonly fieldLabels = input<Partial<JsyFieldLabels>>({});

  private readonly page = inject(DOCUMENT);
  private readonly locale = inject(LOCALE_ID);
  private readonly words = injectLabels("formSession", FORM_SESSION_WORDS, this.labels);
  private readonly rules = injectLabels("field", ENGLISH_FIELD_WORDS, this.fieldLabels);
  protected readonly title = computed(() => this.words().problems(this.problems().length));
  private readonly box = viewChild.required<ElementRef<HTMLElement>>("box");

  /** Read the summary to the person who just sent the form. */
  focus() {
    // The problems appear with the same change, so wait for them.
    requestAnimationFrame(() => this.box().nativeElement.focus());
  }

  protected text(problem: JsyFormProblem) {
    const text = errorText(problem, this.rules(), this.locale);
    const label = problem.label ?? wordsBeside(this.control(problem));
    return label ? `${label}: ${text}` : text;
  }

  protected go(problem: JsyFormProblem) {
    if (problem.fieldTree) return problem.fieldTree().focusBoundControl();
    this.control(problem)?.focus();
  }

  private control({ controlId, fieldTree }: JsyFormProblem) {
    if (fieldTree) return fieldTree().formFieldBindings?.()[0]?.element;
    return controlId ? this.page.getElementById(controlId) : null;
  }
}

/** The words for the state of a session. The reason of the application wins. */
export function savingText(session: JsyFormSession<unknown>, words: JsyFormSessionLabels) {
  const state = session.state();
  if (state === "changed" && session.restored()) return words.restored;
  if (state === "failed") return session.failure() ?? words.failed;
  return words[state];
}

/**
 * Says whether the changes are safe and offers the one step that helps. The time stands outside the
 * live region, because its words change every minute and nobody wants to hear that.
 */
@Component({
  selector: "jsy-save-status",
  imports: [JsyButton, JsyTime],
  host: { class: "jsy-cluster" },
  template: `
    <span [class]="tone()">
      @if (session().state() === "saving") { <span class="jsy-spinner" aria-hidden="true"></span> }
      <span>
        <span #place [attr.role]="quiet() ? null : 'status'" tabindex="-1">{{ text() }}</span>
        @if (session().state() === "saved" && session().savedAt(); as time) {&ngsp;<time [jsyTime]="time"></time>}
      </span>
    </span>
    @switch (session().state()) {
      @case ("failed") {
        @if (!quiet()) { <button jsyButton type="button" (click)="act('save')">{{ words().retry }}</button> }
      }
      @case ("conflict") {
        <button jsyButton type="button" (click)="act('useTheirs')">{{ words().useTheirs }}</button>
        <button jsyButton type="button" variant="negative" (click)="act('keepMine')">{{ words().keepMine }}</button>
      }
      @case ("changed") {
        @if (session().restored()) {
          <button jsyButton type="button" variant="quiet" (click)="act('discard')">{{ words().discard }}</button>
        }
      }
    }
  `,
})
export class JsySaveStatus {
  readonly session = input.required<JsyFormSession<unknown>>();
  readonly labels = input<Partial<JsyFormSessionLabels>>({});
  /** @internal The control around it says what matters and has the button for saving. */
  readonly quiet = input(false, { transform: booleanAttribute });
  protected readonly words = injectLabels("formSession", FORM_SESSION_WORDS, this.labels);

  protected readonly text = computed(() => savingText(this.session(), this.words()));
  protected readonly tone = computed(() => {
    const tones = {
      unchanged: "jsy-status",
      changed: "jsy-status jsy-status--waiting",
      saving: "jsy-status",
      saved: "jsy-status jsy-status--positive",
      failed: "jsy-status jsy-status--negative",
      offline: "jsy-status jsy-status--warning",
      conflict: "jsy-status jsy-status--warning",
    } as const;
    return tones[this.session().state()];
  });
  private readonly place = viewChild.required<ElementRef<HTMLElement>>("place");

  protected act(step: "save" | "useTheirs" | "keepMine" | "discard") {
    // The pressed button is about to go, so the text beside it keeps the place of the reader.
    this.place().nativeElement.focus({ preventScroll: true });
    void this.session()[step]();
  }
}
