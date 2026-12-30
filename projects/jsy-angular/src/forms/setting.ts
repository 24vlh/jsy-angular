import { NgTemplateOutlet } from "@angular/common";
import {
  afterEveryRender,
  afterRenderEffect,
  Component,
  computed,
  contentChild,
  Directive,
  ElementRef,
  forwardRef,
  inject,
  input,
  LOCALE_ID,
  signal,
  untracked,
} from "@angular/core";
import { uniqueId } from "../ids";
import { injectLabels, type JsySettingLabels } from "../labels";
import { Press } from "../press";
import { ENGLISH_FIELD_WORDS } from "./field";
import { errorText } from "./field-state";
import { issueOf } from "./native-input";
import type { JsySettingValue } from "./setting-state";

/**
 * One row for one setting: its name, one sentence that explains it, and the control at the end. Use a
 * label for a switch or a box, so that the whole row can be pressed, a link for a page and a div for
 * everything else. Rows stand together in .jsy-settings.
 */
@Component({
  selector: "[jsySetting]",
  imports: [NgTemplateOutlet],
  host: { class: "jsy-setting" },
  template: `
    <ng-template #name>
      <span [id]="titleId()">{{ title() }}</span>&ngsp;<small role="status">{{ state() }}</small>
    </ng-template>
    <ng-template #own><ng-content /></ng-template>
    <ng-content select="[jsySettingIcon]" />
    <span class="jsy-setting__text">
      @if (control() && !whole) {
        <label class="jsy-setting__title" [for]="controlId()"><ng-container [ngTemplateOutlet]="name" /></label>
      } @else {
        <span class="jsy-setting__title"><ng-container [ngTemplateOutlet]="name" /></span>
      }
      @if (hint(); as hint) { <span class="jsy-setting__hint" [id]="hintId()">{{ hint }}</span> }
      @if (message(); as message) {
        <p class="jsy-field__error" role="alert" [id]="errorId()">{{ message }}</p>
      }
    </span>
    @if (whole) {
      <ng-container [ngTemplateOutlet]="own" />
    } @else {
      <span class="jsy-setting__control"><ng-container [ngTemplateOutlet]="own" /></span>
    }
  `,
})
export class JsySetting {
  /** The name in two to four words. */
  readonly title = input.required<string>({ alias: "jsySetting" });
  readonly hint = input<string | null>(null);
  /** A message of the application. What the control reports stands here by itself. */
  readonly error = input<string | null>(null);
  readonly controlId = input(uniqueId("setting"));
  readonly labels = input<Partial<JsySettingLabels>>({});

  /** @internal */
  readonly titleId = computed(() => `${this.controlId()}-title`);
  protected readonly hintId = computed(() => `${this.controlId()}-hint`);
  protected readonly errorId = computed(() => `${this.controlId()}-error`);
  protected readonly control = contentChild(forwardRef(() => JsySettingControl));
  protected readonly whole =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.localName === "label";
  private readonly words = injectLabels(
    "setting",
    {
      saving: "Saving",
      late: "No answer yet",
      refused: "Not saved. The earlier value is back.",
    },
    this.labels,
  );
  // The words stand beside the name, so no row below moves when a change begins and ends.
  protected readonly state = computed(() => {
    const setting = this.control()?.setting();
    if (!setting?.waiting()) return "";
    return setting.late() ? this.words().late : this.words().saving;
  });
  // A line that comes or goes during a press would move the button that somebody holds.
  protected readonly message = inject(Press).steady(() => {
    const control = this.control();
    const setting = control?.setting();
    const refused = setting?.refused() ? (setting.failure() ?? this.words().refused) : null;
    return this.error() ?? control?.problem() ?? refused;
  });
  /** @internal */
  readonly descriptions = computed(
    () =>
      [this.hint() && this.hintId(), this.message() && this.errorId()].filter(Boolean).join(" ") ||
      null,
  );
}

const PROBLEMS = {
  badInput: "invalid",
  valueMissing: "required",
  rangeUnderflow: "min",
  rangeOverflow: "max",
  stepMismatch: "step",
} as const;

/**
 * The native control of a setting row. It has the name and the explanation of its row. With a
 * setting it shows what counts and sends what somebody chooses: a switch, a box or a list at once, a
 * typed value when the person leaves the field or presses Enter.
 */
@Directive({
  selector: "input[jsySettingControl],select[jsySettingControl]",
  host: {
    "[id]": "row.controlId()",
    "[attr.aria-labelledby]": "row.titleId()",
    "[attr.aria-describedby]": "row.descriptions()",
    "[attr.aria-invalid]": "problem() ? 'true' : null",
    "[attr.aria-busy]": "setting()?.waiting() ? 'true' : null",
    "(input)": "typed()",
    "(change)": "direct() && commit()",
    "(blur)": "finish()",
    "(keydown.enter)": "finish()",
  },
})
export class JsySettingControl {
  protected readonly row = inject(JsySetting);
  /** The setting from setting(). Without one the application binds the value itself. */
  readonly setting = input(null, {
    alias: "jsySettingControl",
    transform: (value: JsySettingValue<unknown> | "" | null | undefined) => value || null,
  });
  /** @internal What is wrong with a typed value. It stays in the field and is not sent. */
  readonly problem = signal<string | null>(null);

  private readonly element =
    inject<ElementRef<HTMLInputElement | HTMLSelectElement>>(ElementRef).nativeElement;
  private readonly words = injectLabels("field", ENGLISH_FIELD_WORDS);
  private readonly locale = inject(LOCALE_ID);
  /** Somebody types. Nothing takes the words away until they are sent. */
  private typing = false;

  constructor() {
    // Words that were meant for one device never reach another one.
    afterRenderEffect(() => {
      this.setting()?.subject();
      untracked(() => {
        this.typing = false;
        this.problem.set(null);
        this.show();
      });
    });
    afterRenderEffect(() => {
      this.setting()?.value();
      untracked(() => this.show());
    });
    // The person changed the native control, and the options of a list can come later than its value.
    afterEveryRender({ write: () => this.show() });
  }

  protected direct() {
    return !!this.setting() && /^(checkbox|range|select-one)$/.test(this.element.type);
  }

  protected typed() {
    if (!this.setting()) return;
    this.typing = !this.direct();
    if (this.problem()) this.problem.set(this.fault());
  }

  // A browser reports no input while a time is half typed, so the field itself is asked too.
  protected finish() {
    if (!this.setting() || this.direct()) return;
    if (this.typing || this.element.validity.badInput) this.commit();
  }

  protected commit() {
    const fault = this.fault();
    this.problem.set(fault);
    this.typing = !!fault;
    if (!fault) this.setting()?.choose(this.read());
  }

  private read() {
    const { element } = this;
    if (element.type === "checkbox") return (element as HTMLInputElement).checked;
    const number =
      /^(number|range)$/.test(element.type) ||
      typeof untracked(() => this.setting()?.value()) === "number";
    if (!number) return element.value;
    return element.value === "" ? null : Number(element.value);
  }

  private show() {
    const setting = untracked(this.setting);
    if (!setting || this.typing) return;
    const value = untracked(setting.value);
    const element = this.element as HTMLInputElement;
    if (element.type === "checkbox") {
      if (element.checked !== !!value) element.checked = !!value;
      return;
    }
    const text = value === null || value === undefined ? "" : String(value);
    if (element.value !== text) element.value = text;
  }

  private fault() {
    const element = this.element as HTMLInputElement;
    if (element.validity.valid) return null;
    if (element.validity.customError) return element.validationMessage;
    const issue = issueOf(element);
    const kind = issue ? PROBLEMS[issue] : "invalid";
    const number = element.type === "number";
    const limit = (text: string) => (number ? Number(text) : text);
    const error = {
      kind: issue === "badInput" && number ? "number" : kind,
      min: limit(element.min),
      max: limit(element.max),
    };
    return errorText(error, this.words(), this.locale);
  }
}
