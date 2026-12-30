import { bookmarkIcon, checkIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  linkedSignal,
  model,
  numberAttribute,
  signal,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { ENGLISH_FIELD_WORDS } from "../forms/field";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyShortFormLabels } from "../labels";
import { reasonOf } from "../reason";

export interface JsyShortField {
  readonly name: string;
  readonly label: string;
  /** "code" is for an invitation or a voucher. The keyboard then changes nothing by itself. */
  readonly type?: "text" | "email" | "tel" | "code";
  /** Such as "name" or "email", so that the browser can fill it in. */
  readonly autocomplete?: string;
  readonly optional?: boolean;
  /** What to do when the entry is missing or wrong. */
  readonly error?: string;
}

export type JsyShortFormState = "ready" | "sending" | "failed" | "sent" | "already" | "done";

/** What came of it. "sent" asks people to look into their mail. */
export interface JsyShortFormAnswer {
  readonly state: "sent" | "already" | "done";
  readonly title?: string;
  readonly message?: string;
  readonly icon?: JsyIconData;
  /** Offer the form once more. By default after "sent" and "already". */
  readonly again?: boolean;
}

/** One or two fields and a button. The answer appears in the same place. */
@Component({
  selector: "jsy-short-form",
  imports: [JsyButton, JsyIcon],
  template: `
    <div #area class="jsy-short-form">
      <form #form class="jsy-short-form__form" method="post" novalidate [attr.aria-label]="label()"
        [inert]="answered()" (submit)="submit($event)" (input)="problem.set(null)">
        <div class="jsy-short-form__row">
          @for (field of shown(); track field.name) {
            <label class="jsy-field">
              <span class="jsy-field__label">{{ field.label }}@if (field.optional) { <small>{{ rules().optional }}</small>}</span>
              <input class="jsy-text-input" [type]="field.type === 'code' ? 'text' : (field.type ?? 'text')"
                [name]="field.name" [required]="!field.optional" [readOnly]="state() === 'sending'"
                [attr.autocomplete]="field.autocomplete ?? (field.type === 'code' ? 'off' : null)"
                [attr.autocapitalize]="field.type === 'code' ? 'characters' : null"
                [attr.spellcheck]="field.type === 'code' ? 'false' : null"
                [attr.aria-describedby]="id" [attr.aria-invalid]="problem()?.field === field.name ? 'true' : null">
            </label>
          }
          <button jsyButton type="submit" variant="primary" [busy]="state() === 'sending'">{{ action() ?? words().send }}</button>
        </div>
        @if (problem(); as wrong) {
          <p class="jsy-field__error" [id]="id">{{ wrong.text }}</p>
        } @else {
          <p class="jsy-short-form__note" [id]="id">{{ note() }}</p>
        }
      </form>
      <div #answer class="jsy-short-form__answer" role="group" tabindex="-1" [attr.aria-labelledby]="id + '-answer'"
        [inert]="!answered()">
        <span class="jsy-state__sign" [class.jsy-state__sign--action]="reply().state !== 'already'">
          <svg [jsyIcon]="reply().icon"></svg>
        </span>
        <h3 [id]="id + '-answer'" [attr.aria-level]="headingLevel()">{{ reply().title }}</h3>
        <p>{{ reply().message }}</p>
        <div class="jsy-cluster">
          @if (reply().again) {
            <button jsyButton type="button" (click)="restart()">{{ words().again }}</button>
          }
          <ng-content/>
        </div>
      </div>
      <output class="jsy-sr-only">{{ spoken() }}</output>
    </div>
  `,
})
export class JsyShortForm {
  /** Names the form, such as "The harbour letter". */
  readonly label = input.required<string>();
  /** Send the entries by name. Return what came of it, or throw an Error with words for people. */
  readonly send =
    input.required<
      (
        entries: Readonly<Record<string, string>>,
      ) => Promise<JsyShortFormAnswer | JsyShortFormAnswer["state"]>
    >();
  /** By default one field for an email address. */
  readonly fields = input<readonly JsyShortField[]>([]);
  /** The words on the button. */
  readonly action = input<string | null>(null);
  /** What happens with the entry. An error takes this place. */
  readonly note = input("");
  /** Start with "already" or "done" when the application knows the answer. */
  readonly state = model<JsyShortFormState>("ready");
  readonly headingLevel = input(3, { transform: numberAttribute });
  readonly labels = input<Partial<JsyShortFormLabels>>({});

  protected readonly id = uniqueId("short-form");
  protected readonly rules = injectLabels("field", ENGLISH_FIELD_WORDS);
  protected readonly words = injectLabels(
    "shortForm",
    {
      email: "Email address",
      send: "Send",
      sending: "Sending",
      failed:
        "Not sent, because the server did not answer. What you typed is still here. Try again.",
      sentTitle: "Check your mail",
      sentMessage: (entry) => `We sent a link to ${entry}. Open it to finish.`,
      alreadyTitle: "You are already on the list",
      alreadyMessage: "Nothing was changed.",
      doneTitle: "Done",
      doneMessage: "",
      again: "Use another entry",
    },
    this.labels,
  );
  protected readonly shown = computed<readonly JsyShortField[]>(() =>
    this.fields().length
      ? this.fields()
      : [{ name: "email", label: this.words().email, type: "email", autocomplete: "email" }],
  );
  protected readonly problem = linkedSignal<
    JsyShortFormState,
    { readonly text: string; readonly field?: string } | null
  >({
    source: this.state,
    computation: (state) => (state === "failed" ? { text: this.words().failed } : null),
  });
  protected readonly answered = computed(() => ["sent", "already", "done"].includes(this.state()));
  private readonly last = signal<JsyShortFormAnswer | null>(null);
  private readonly entry = signal("");
  // Until there is an answer, the likely one keeps the room that it will need.
  protected readonly reply = computed(() => {
    const words = this.words();
    const state = this.answered() ? (this.state() as JsyShortFormAnswer["state"]) : "sent";
    const usual = {
      sent: { title: words.sentTitle, message: words.sentMessage(this.entry()), icon: checkIcon },
      already: { title: words.alreadyTitle, message: words.alreadyMessage, icon: bookmarkIcon },
      done: { title: words.doneTitle, message: words.doneMessage, icon: checkIcon },
    }[state];
    const own = this.last()?.state === state ? this.last() : null;
    return {
      state,
      title: own?.title ?? usual.title,
      message: own?.message ?? usual.message,
      icon: own?.icon ?? usual.icon,
      again: own?.again ?? state !== "done",
    };
  });
  protected readonly spoken = signal("");
  private readonly area = viewChild.required<ElementRef<HTMLElement>>("area");
  private readonly form = viewChild.required<ElementRef<HTMLFormElement>>("form");
  private readonly answer = viewChild.required<ElementRef<HTMLElement>>("answer");
  private turn = 0;
  private next: "answer" | "field" | null = null;

  constructor() {
    afterRenderEffect(() => {
      const answered = this.answered();
      const next = this.next;
      this.next = null;
      if (next === "answer" && answered) this.answer().nativeElement.focus({ preventScroll: true });
      if (next === "field" && !answered) {
        const [field] = this.inputs();
        field?.focus();
        field?.select();
      }
    });
  }

  /** Show the form again with what was typed. */
  restart() {
    this.turn += 1;
    this.next = "field";
    this.spoken.set("");
    this.state.set("ready");
  }

  protected async submit(event: Event) {
    event.preventDefault();
    if (this.state() === "sending" || this.answered()) return;
    const fields = this.inputs();
    const wrong = fields.find((field) => !field.validity.valid || this.blank(field));
    if (wrong) {
      const own = this.shown().find(({ name }) => name === wrong.name)?.error;
      this.problem.set({ field: wrong.name, text: own ?? this.explain(wrong) });
      wrong.focus();
      return;
    }
    this.turn += 1;
    const turn = this.turn;
    const entries = Object.fromEntries(fields.map((field) => [field.name, field.value.trim()]));
    this.entry.set(fields[0]?.value.trim() ?? "");
    this.spoken.set(this.words().sending);
    this.state.set("sending");
    try {
      const answer = await this.send()(entries);
      if (turn !== this.turn) return;
      this.last.set(typeof answer === "string" ? { state: answer } : answer);
      this.spoken.set("");
      const { activeElement, body } = this.area().nativeElement.ownerDocument;
      // Whoever went on to another part of the page hears the answer and keeps their place.
      if (activeElement === body || this.area().nativeElement.contains(activeElement))
        this.next = "answer";
      this.state.set(this.last()?.state ?? "done");
      if (!this.next) this.spoken.set(this.reply().title);
    } catch (error) {
      if (turn !== this.turn) return;
      this.state.set("failed");
      const text = reasonOf(error) ?? this.words().failed;
      this.problem.set({ text });
      this.spoken.set(text);
    }
  }

  private inputs() {
    return Array.from(this.form().nativeElement.querySelectorAll("input"));
  }

  // The browser accepts spaces in a required field.
  private blank(field: HTMLInputElement) {
    return field.required && !field.value.trim();
  }

  private explain(field: HTMLInputElement) {
    if (this.blank(field)) return this.rules().required;
    return field.validity.typeMismatch ? this.rules().email : this.rules().invalid;
  }
}
