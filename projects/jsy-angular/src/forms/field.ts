import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  contentChild,
  Directive,
  type DoCheck,
  ElementRef,
  forwardRef,
  inject,
  input,
  LOCALE_ID,
  signal,
} from "@angular/core";
import { uniqueId } from "../ids";
import { injectLabels, type JsyFieldLabels } from "../labels";
import { Press } from "../press";
import { errorTexts, type JsyFieldError } from "./field-state";

export const ENGLISH_FIELD_WORDS: JsyFieldLabels = {
  optional: "Optional",
  count: (used, limit) => `${used} of ${limit}`,
  required: "Fill in this field.",
  min: (limit) => `Use ${limit} or more.`,
  max: (limit) => `Use ${limit} or less.`,
  minLength: (limit) => `Use at least ${limit} characters.`,
  maxLength: (limit) => `Use at most ${limit} characters.`,
  email: "Write the whole email address, also the part after the @.",
  number: "Use digits only.",
  whole: "Use a whole number.",
  step: "This value lies between two allowed steps.",
  invalid: "Check this entry.",
};

/** What a label, a hint and the messages have in common for one control and for a group. */
@Directive()
export abstract class JsyFieldBase {
  readonly label = input.required<string>();
  readonly hint = input<string | null>(null);
  /** Something to consider. It does not stop the form. */
  readonly warning = input<string | null>(null);
  /** A message that shows at once, for example from the server. */
  readonly error = input<string | null>(null);
  /** The rules that fail now. They show when the reader has left the field. */
  readonly errors = input<readonly JsyFieldError[]>([]);
  readonly touched = input(false, { transform: booleanAttribute });
  /** Mark the few fields that may stay empty instead of all the others. */
  readonly optional = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsyFieldLabels>>({});

  /** @internal The ID that the label points to. The IDs of the messages start with it. */
  abstract readonly anchor: () => string;
  /** What Signal Forms or reactive forms report for the control. */
  protected abstract readonly failing: () => readonly JsyFieldError[];
  readonly hintId = computed(() => `${this.anchor()}-hint`);
  readonly warningId = computed(() => `${this.anchor()}-warning`);
  readonly errorId = computed(() => `${this.anchor()}-error`);
  protected readonly words = injectLabels("field", ENGLISH_FIELD_WORDS, this.labels);
  private readonly locale = inject(LOCALE_ID);
  private readonly press = inject(Press);

  // The press that leaves a field often goes to the button below it. A line that comes or goes
  // would move that button before the press ends, and the press would be lost.
  protected readonly caution = this.press.steady(this.warning);
  readonly messages = this.press.steady<readonly string[]>(() => {
    const own = this.error();
    const failing = [...(this.touched() ? this.errors() : []), ...this.failing()];
    const texts = errorTexts(failing, this.words(), this.locale);
    return own ? [own, ...texts.filter((text) => text !== own)] : texts;
  });
  readonly descriptions = computed(() => [
    ...(this.hint() ? [this.hintId()] : []),
    ...(this.caution() ? [this.warningId()] : []),
    ...(this.messages().length ? [this.errorId()] : []),
  ]);
}

/**
 * One visible label and its messages for one native control.
 * Project .jsy-field__group when a small button belongs inside the field.
 */
@Component({
  selector: "jsy-field",
  host: { class: "jsy-field" },
  template: `
    <label class="jsy-field__label" [for]="anchor()">{{ label() }}
      @if (optional()) { <small>{{ words().optional }}</small> }
      @if (limit(); as limit) { <small aria-hidden="true">{{ words().count(used(), limit) }}</small> }
    </label>
    <ng-content select="[jsyFieldControl],.jsy-field__group" />
    @if (hint(); as hint) { <span class="jsy-field__hint" [id]="hintId()">{{ hint }}</span> }
    @if (caution(); as warning) {
      <span class="jsy-status jsy-status--warning" [id]="warningId()">{{ warning }}</span>
    }
    @if (messages().length) {
      <div role="alert" [id]="errorId()">
        @for (message of messages(); track $index) { <p class="jsy-field__error">{{ message }}</p> }
      </div>
    }
    @if (limit(); as limit) {
      <span class="jsy-sr-only" role="status">{{ used() >= limit * 0.9 ? words().count(used(), limit) : "" }}</span>
    }
  `,
})
export class JsyField extends JsyFieldBase {
  readonly controlId = input(uniqueId("field"));
  /** Counts the characters. People can still write more and shorten it afterwards. */
  readonly limit = input<number | null>(null);
  /** @internal */
  readonly used = signal(0);
  private readonly control = contentChild(forwardRef(() => JsyFieldControl));
  readonly anchor = computed(() => this.control()?.id() || this.controlId());
  protected readonly failing = computed(() => {
    const control = this.control();
    return control?.touched() ? control.errors() : [];
  });
}

/**
 * Connects the native control with its label and messages. Value, events and focus stay native.
 * With [formField] of Signal Forms, Angular fills "errors" and "touched" by itself.
 */
@Directive({
  selector: "input[jsyFieldControl],select[jsyFieldControl],textarea[jsyFieldControl]",
  host: {
    "[id]": "field.anchor()",
    "[attr.aria-describedby]": "descriptions()",
    "[attr.aria-invalid]": "field.messages().length ? 'true' : null",
    "(input)": "count()",
  },
})
export class JsyFieldControl implements DoCheck {
  protected readonly field = inject(JsyField);
  readonly describedBy = input<string | null>(null, { alias: "aria-describedby" });
  /** Your own ID. Without one the field makes it. */
  readonly id = input<string | null>(null);
  readonly errors = input<readonly JsyFieldError[]>([]);
  readonly touched = input(false, { transform: booleanAttribute });
  /** @internal The longest text that Signal Forms allows. */
  readonly maxLength = input<number | string | undefined>();
  /** @internal What the field counts instead of the characters. */
  readonly amount = input<number>();
  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected readonly descriptions = computed(() => {
    const own = this.describedBy()?.trim().split(/\s+/).filter(Boolean) ?? [];
    return [...new Set([...own, ...this.field.descriptions()])].join(" ") || null;
  });

  constructor() {
    // The browser would cut a pasted text without a word. With a counter people see what is too much.
    afterRenderEffect(() => {
      if (this.maxLength() !== undefined && this.field.limit())
        this.element.removeAttribute("maxlength");
    });
  }

  ngDoCheck() {
    this.count();
  }

  protected count() {
    if (this.field.limit()) this.field.used.set(this.amount() ?? this.element.value?.length ?? 0);
  }
}
