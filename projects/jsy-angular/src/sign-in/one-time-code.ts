import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  effect,
  Injector,
  inject,
  input,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyField, JsyFieldControl } from "../forms/field";
import { JsyValueControl } from "../forms/value-control";
import { injectLabels, type JsyCodeEntryLabels } from "../labels";
import { codeDigits } from "./code-state";

const WORDS: JsyCodeEntryLabels = {
  hint: (digits) => `${digits} digits. The last one sends the code.`,
  resend: "Send a new code",
  resendIn: (seconds) => `Next code in ${seconds} s`,
};

/**
 * One field for the digits of a message. It takes a pasted code with spaces and the code that a
 * phone offers. The last digit sends the form around it.
 */
@Component({
  selector: "jsy-one-time-code",
  imports: [JsyField, JsyFieldControl],
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint() ?? words().hint(length())"
      [warning]="warning()" [error]="error()" [errors]="failing()" [touched]="true">
      <div class="jsy-one-time-code" ngProjectAs="[jsyFieldControl]" [style.--jsy-code-length]="length()">
        <input #field jsyFieldControl inputmode="numeric" autocomplete="one-time-code" spellcheck="false"
          [attr.name]="name() || null" [required]="required()" [readOnly]="readonly()" [disabled]="disabled()"
          (input)="take()" (blur)="leave()">
      </div>
    </jsy-field>
  `,
})
export class JsyOneTimeCode extends JsyValueControl {
  readonly value = model("");
  readonly length = input(6, { transform: numberAttribute });
  readonly labels = input<Partial<JsyCodeEntryLabels>>({});
  /** Every digit is there. Use it when there is no form around the field. */
  readonly completed = output<string>();

  protected readonly words = injectLabels("codeEntry", WORDS, this.labels);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");
  private readonly injector = inject(Injector);

  constructor() {
    super();
    // The browser may have filled the field before the page was taken over.
    afterNextRender(() => {
      if (this.field().nativeElement.value) this.take();
    });
    afterRenderEffect(() => {
      const value = this.value();
      const field = this.field().nativeElement;
      if (field.value !== value) field.value = value;
    });
    // The digits are marked after a wrong code, so typing replaces them.
    afterRenderEffect(() => {
      if (!this.error()) return;
      const field = this.field().nativeElement;
      const { activeElement } = field.ownerDocument;
      if (field === activeElement || field.form?.contains(activeElement)) this.focus();
    });
  }

  focus(options?: FocusOptions) {
    untracked(() => {
      const field = this.field().nativeElement;
      field.focus(options);
      field.select();
    });
  }

  protected take() {
    const field = this.field().nativeElement;
    const before = this.value();
    const code = codeDigits(field.value, this.length());
    if (field.value !== code) field.value = code;
    this.value.set(code);
    if (code.length < this.length() || code === before) return;
    // Everything around the field has the code first. Otherwise a refusal in the same moment could
    // not empty it: the page would see no difference to what it drew last.
    afterNextRender(
      () => {
        if (this.value() !== code) return;
        this.completed.emit(code);
        field.form?.requestSubmit();
      },
      { injector: this.injector },
    );
  }
}

/** Asks for another code and then waits, so that nobody gets ten of them. */
@Component({
  selector: "button[jsyButton][jsyResend]",
  host: { type: "button", "(click)": "send()" },
  template: `{{ left() ? words().resendIn(left()) : words().resend }}`,
})
export class JsyResend {
  /** Seconds before the next code. */
  readonly wait = input(30, {
    alias: "jsyResend",
    transform: (value: unknown) => numberAttribute(value, 30),
  });
  readonly labels = input<Partial<JsyCodeEntryLabels>>({});
  readonly resendRequested = output<void>();

  protected readonly left = signal(0);
  protected readonly words = injectLabels("codeEntry", WORDS, this.labels);

  constructor() {
    const waiting = computed(() => this.left() > 0);
    inject(JsyButton).heldBy.set(waiting);
    effect((cleanup) => {
      if (!waiting()) return;
      const until = Date.now() + untracked(this.left) * 1000;
      const timer = setInterval(
        () => this.left.set(Math.max(0, Math.ceil((until - Date.now()) / 1000))),
        1000,
      );
      cleanup(() => clearInterval(timer));
    });
  }

  protected send() {
    this.left.set(this.wait());
    this.resendRequested.emit();
  }
}
