import { copyIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyField, JsyFieldControl } from "../forms/field";
import { JsyShowPassword } from "../forms/show-password";
import { optionalNumber } from "../forms/value-control";
import { JsyIcon, type JsyIconData } from "../icon";
import { JsyPasswordControl } from "./password-control";
import {
  commonPassword,
  containsWord,
  type JsyPasswordRule,
  openRules,
  suggestPassword,
} from "./password-state";

/** A field for a new password. Its rules tick off while someone types. */
@Component({
  selector: "jsy-new-password",
  imports: [JsyButton, JsyField, JsyFieldControl, JsyIcon, JsyShowPassword],
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [warning]="warning()"
      [error]="error()" [errors]="messages()" [touched]="true" [optional]="optional()">
      <div class="jsy-field__group">
        <input #field jsyFieldControl class="jsy-text-input" type="password" autocomplete="new-password"
          autocapitalize="off" spellcheck="false" [aria-describedby]="controlId() + '-rules'"
          [attr.name]="name() || null" [required]="required()" [readOnly]="readonly()" [disabled]="disabled()"
          (input)="value.set(field.value)" (blur)="exit()" (invalid)="asked.set(true)">
        <button jsyButton variant="quiet" class="jsy-button--icon" [attr.aria-label]="words().show"
          [disabled]="disabled()" [jsyShowPassword]="field" #show="jsyShowPassword">
          <svg [jsyIcon]="show.shown() ? hidden : visible"></svg>
        </button>
      </div>
      <ul class="jsy-rules" ngProjectAs=".jsy-field__group" [id]="controlId() + '-rules'">
        @for (rule of all(); track rule.label) {
          <li [attr.data-jsy-rule]="open().includes(rule) ? (asked() || touched() ? 'open' : null) : 'met'">{{ rule.label }}</li>
        }
      </ul>
      @if (suggest()) {
        <div class="jsy-cluster" ngProjectAs=".jsy-field__group">
          <button jsyButton type="button" [disabled]="disabled() || readonly()" (click)="take()">{{ words().suggest }}</button>
          @if (value()) {
            <button jsyButton type="button" [disabled]="disabled()" (click)="copy()">
              <svg [jsyIcon]="copyIcon"></svg>{{ told() || words().copy }}
            </button>
          }
        </div>
      }
    </jsy-field>
    <output class="jsy-sr-only">{{ spoken() }}</output>
    <output class="jsy-sr-only">{{ told() }}</output>
  `,
})
export class JsyNewPassword extends JsyPasswordControl {
  /** 12 characters, unless the control or its form asks for another length. */
  readonly minLength = input<number, unknown>(12, {
    transform: (value) => optionalNumber(value) ?? 12,
  });
  /**
   * Words that must not be part of it, such as the name of the person. Its line is there from the
   * start, also with an empty list. A line that came with the name would move the button below.
   */
  readonly avoid = input<readonly string[] | null>(null);
  /** Replaces the usual rules: long enough, without the avoided words, not a common one. */
  readonly rules = input<readonly JsyPasswordRule[] | null>(null);
  /**
   * Offer a strong password. True takes the one of this library, a function one of your own. It
   * stands readable in the field, and nothing is suggested before somebody asks.
   */
  readonly suggest = input<boolean | (() => string), boolean | "" | (() => string)>(false, {
    transform: (value) => value === "" || value,
  });

  protected readonly copyIcon: JsyIconData = copyIcon;
  protected readonly all = computed<readonly JsyPasswordRule[]>(() => {
    const own = this.rules();
    if (own) return own;
    const words = this.words();
    const length = this.minLength();
    const avoid = this.avoid();
    return [
      { label: words.length(length), met: (password) => password.length >= length },
      ...(avoid
        ? [{ label: words.avoid, met: (password: string) => !containsWord(password, avoid) }]
        : []),
      { label: words.common, met: (password) => !commonPassword(password) },
    ];
  });
  protected readonly open = computed(() => openRules(this.value(), this.all()));
  /** True when every rule is met. */
  override readonly accepted = computed(() => !this.open().length);
  protected readonly asked = signal(false);
  private readonly remaining = computed(() =>
    this.words().open(
      this.open()
        .map((rule) => rule.label)
        .join(", "),
    ),
  );
  // The list already shows what a form rule for the same thing would repeat.
  protected readonly messages = computed(() =>
    this.failing().filter((error) => error.message || error.kind === "required"),
  );
  protected readonly spoken = signal("");
  private readonly suggestion = signal("");
  private readonly eye = viewChild.required(JsyShowPassword);
  // Another password has not been copied yet.
  protected readonly copied = linkedSignal<string, "copied" | "manual" | null>({
    source: this.value,
    computation: () => null,
  });
  protected readonly told = computed(() => {
    const copied = this.copied();
    return copied ? this.words()[copied] : "";
  });

  constructor() {
    super();
    afterRenderEffect(() => {
      const value = this.value();
      const field = this.field().nativeElement;
      // A form that checks itself stops here, and the open rules say why.
      field.setCustomValidity(value && !this.accepted() ? this.remaining() : "");
    });
    effect((cleanup) => {
      const words = this.words();
      const good = this.value() === this.suggestion() ? words.suggested : words.met;
      const text = this.accepted() ? good : this.remaining();
      if (!this.value()) return this.spoken.set("");
      const timer = setTimeout(() => this.spoken.set(text), 800);
      cleanup(() => clearTimeout(timer));
    });
    effect(() => {
      if (!this.value()) untracked(() => this.asked.set(false));
    });
    effect((cleanup) => {
      // The advice to copy by hand stays until the password changes.
      if (this.copied() !== "copied") return;
      const timer = setTimeout(() => this.copied.set(null), 4000);
      cleanup(() => clearTimeout(timer));
    });
  }

  protected exit() {
    if (this.value()) this.asked.set(true);
    this.leave();
  }

  protected take() {
    const own = this.suggest();
    let next = typeof own === "function" ? own() : suggestPassword(this.minLength());
    // Its letters can happen to hold a word to avoid. A rule that no suggestion meets stays open.
    if (typeof own !== "function")
      for (let left = 50; left && openRules(next, this.all()).length; left--)
        next = suggestPassword(this.minLength());
    // The same words again would not be read out.
    this.spoken.set("");
    this.suggestion.set(next);
    this.value.set(next);
    this.eye().show();
  }

  protected async copy() {
    const value = this.value();
    let done = true;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      if (this.value() !== value) return;
      // The clipboard needs HTTPS. A device on the local network often has none. Then the field
      // itself is copied, and a browser does that only while its text can be read.
      const field = this.field().nativeElement;
      const { activeElement } = field.ownerDocument;
      const type = field.type;
      field.type = "text";
      field.focus();
      field.select();
      done = field.ownerDocument.execCommand("copy");
      if (done) {
        field.type = type;
        (activeElement as HTMLElement | null)?.focus();
      } else this.eye().show();
    }
    if (this.value() === value) this.copied.set(done ? "copied" : "manual");
  }
}
