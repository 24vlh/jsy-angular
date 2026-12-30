import { NgTemplateOutlet } from "@angular/common";
import {
  afterRenderEffect,
  Component,
  computed,
  contentChildren,
  Directive,
  ElementRef,
  inject,
  input,
  isDevMode,
  LOCALE_ID,
  TemplateRef,
  untracked,
} from "@angular/core";
import { ENGLISH_FIELD_WORDS, JsyField, JsyFieldControl } from "../forms/field";
import { JsyFieldGroup } from "../forms/field-group";
import { errorText, type JsyFieldError } from "../forms/field-state";
import { JsyFileChooser } from "../forms/file-chooser";
import { JsySearchSelect } from "../forms/search-select";
import { injectLabels, type JsyDescribedFormLabels, type JsyFieldLabels } from "../labels";
import { Press } from "../press";
import type {
  JsyDescribedChoice,
  JsyDescribedField,
  JsyDescribedForm,
  JsyDescribedOwn,
  JsyDescribedValue,
} from "./described-form-state";
import { JsyEnteredNumber } from "./entered-number";

/** The fields of one kind of the application. A list from a server does not name its kinds. */
type Own<Fields extends readonly JsyDescribedField[], Kind> = JsyDescribedOwn extends Fields[number]
  ? JsyDescribedOwn
  : Extract<Fields[number], { readonly kind: "own"; readonly own: Kind }>;

/** What the template of an own kind gets for one field. */
export interface JsyDescribedKindContext<Field, Value> {
  readonly $implicit: Field;
  readonly value: Value;
  readonly set: (value: Value) => void;
  /** Call it when somebody leaves the control. Then its problem may show. */
  readonly leave: () => void;
  /** For [errors] of a jsy-field, together with "touched". */
  readonly errors: readonly JsyFieldError[];
  /** The ID of the control. The way to a missing answer leads there. */
  readonly controlId: string;
}

/**
 * Draws a kind of the application. The name of the kind and the form give the type of the value:
 * `<app-shelf *jsyDescribedKind="'shelf' of form; let field; let value = value; let set = set">`
 */
@Directive({ selector: "ng-template[jsyDescribedKind]" })
export class JsyDescribedKind<
  const Fields extends readonly JsyDescribedField[],
  Kind extends Extract<Fields[number], { readonly kind: "own" }>["own"],
> {
  readonly kind = input.required<Kind>({ alias: "jsyDescribedKind" });
  readonly form = input.required<JsyDescribedForm<Fields>>({ alias: "jsyDescribedKindOf" });
  /** @internal */
  readonly template =
    inject<TemplateRef<JsyDescribedKindContext<JsyDescribedOwn, unknown>>>(TemplateRef);

  static ngTemplateContextGuard<
    const Fields extends readonly JsyDescribedField[],
    Kind extends Extract<Fields[number], { readonly kind: "own" }>["own"],
  >(
    _: JsyDescribedKind<Fields, Kind>,
    context: unknown,
  ): context is JsyDescribedKindContext<Own<Fields, Kind>, JsyDescribedValue<Own<Fields, Kind>>> {
    return true;
  }
}

/** The fields of a described form that apply now. Your own <form novalidate> and its button stand around it. */
@Component({
  selector: "jsy-described-fields",
  imports: [
    JsyEnteredNumber,
    JsyField,
    JsyFieldControl,
    JsyFieldGroup,
    JsyFileChooser,
    JsySearchSelect,
    NgTemplateOutlet,
  ],
  host: { class: "jsy-stack" },
  template: `
    @for (whose of [{ subject: form().subject() }]; track whose.subject) {
      @for (field of form().fields(); track field.name) {
        @let name = field.name;
        @let id = form().controlId(name);
        @let errors = faults().get(name) ?? [];
        @switch (field.kind) {
          @case ("box") {
            <div class="jsy-field">
              <label class="jsy-choice">
                <input #box class="jsy-checkbox" type="checkbox" [id]="id" [checked]="is(name, true)"
                  [attr.aria-invalid]="errors.length ? 'true' : null"
                  [attr.aria-describedby]="errors.length ? id + '-error' : null"
                  (change)="set(name, box.checked)" (blur)="form().leave(name)">
                <span>{{ field.label }}@if (field.hint) { <small>{{ field.hint }}</small> }</span>
              </label>
              @if (errors.length) {
                <div role="alert" [id]="id + '-error'">
                  <p class="jsy-field__error">{{ errors[0].message }}</p>
                </div>
              }
            </div>
          }
          @case ("choice") {
            @let first = firstOf(field);
            <fieldset jsyFieldGroup [controlId]="id + '-group'" [label]="field.label" [hint]="field.hint ?? null"
              [optional]="!!field.optional" [errors]="errors" touched [labels]="fieldLabels()">
              @for (option of field.options; track option.id) {
                <label class="jsy-choice">
                  <input class="jsy-radio" type="radio" [name]="id" [value]="option.id" [required]="!field.optional"
                    [id]="option.id === first ? id : id + '-' + $index" [disabled]="!!option.disabled"
                    [checked]="!option.disabled && is(name, option.id)" (change)="set(name, option.id)">
                  <span>{{ option.label }}@if (option.detail) { <small>{{ option.detail }}</small> }</span>
                </label>
              }
              @if (first === undefined) { <p tabindex="-1" [id]="id">{{ field.none ?? words().none }}</p> }
            </fieldset>
          }
          @case ("search") {
            <jsy-search-select [controlId]="id" [label]="field.label" [hint]="field.hint ?? null"
              [optional]="!!field.optional" [required]="!field.optional" [options]="field.options"
              [labels]="field.labels ?? {}" [errors]="errors" [touched]="!!errors.length"
              [value]="chosen(name)" (valueChange)="set(name, $event)" (touch)="form().leave(name)"/>
          }
          @case ("file") {
            <jsy-file-chooser [controlId]="id" [label]="field.label" [hint]="field.hint ?? null"
              [optional]="!!field.optional" [accept]="field.accept ?? null" [maxSize]="field.maxSize"
              [multiple]="!!field.multiple" [maxFiles]="field.maxFiles" [labels]="field.labels ?? {}"
              [errors]="errors" [touched]="!!errors.length"
              [value]="files(name)" (valueChange)="set(name, $event)" (touch)="form().leave(name)"/>
          }
          @case ("number") {
            <jsy-field [controlId]="id" [label]="field.label" [hint]="field.hint ?? null"
              [optional]="!!field.optional" [errors]="errors" touched [labels]="fieldLabels()">
              <div class="jsy-field__group">
                <input jsyFieldControl class="jsy-text-input" type="number" [jsyEnteredNumber]="name" [of]="form()"
                  [min]="field.min ?? null" [max]="field.max ?? null" [step]="field.step ?? 1"
                  [required]="!field.optional"
                  [aria-describedby]="field.unit ? id + '-unit' : null" (blur)="form().leave(name)">
                @if (field.unit) { <span class="jsy-field__suffix" [id]="id + '-unit'">{{ field.unit }}</span> }
              </div>
            </jsy-field>
          }
          @case ("text") {
            <jsy-field [controlId]="id" [label]="field.label" [hint]="field.hint ?? null"
              [optional]="!!field.optional" [errors]="errors" touched [labels]="fieldLabels()">
              <input #text jsyFieldControl class="jsy-text-input"
                [attr.inputmode]="field.inputMode ?? null" [attr.autocomplete]="field.autocomplete ?? null"
                [required]="!field.optional" [value]="form().entered()[name] ?? ''"
                (input)="set(name, text.value)" (blur)="form().leave(name)">
            </jsy-field>
          }
          @case ("own") {
            @if (own().get(name); as own) {
              <ng-container [ngTemplateOutlet]="own.drawing" [ngTemplateOutletContext]="own.context"/>
            }
          }
        }
      }
    }
  `,
})
export class JsyDescribedFields {
  readonly form = input.required<JsyDescribedForm>();
  readonly labels = input<Partial<JsyDescribedFormLabels>>({});
  readonly fieldLabels = input<Partial<JsyFieldLabels>>({});

  protected readonly words = injectLabels(
    "describedForm",
    { none: "There is nothing to choose now." },
    this.labels,
  );
  private readonly rules = injectLabels("field", ENGLISH_FIELD_WORDS, this.fieldLabels);
  private readonly locale = inject(LOCALE_ID);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly kinds = contentChildren(JsyDescribedKind);

  /** The problems that show, in words. A line that comes or goes never moves what somebody presses. */
  protected readonly faults = inject(Press).steady<ReadonlyMap<string, readonly JsyFieldError[]>>(
    () => {
      const form = this.form();
      // Read also while nothing is wrong, so that a field that goes and comes back starts anew.
      const shown = form.shown();
      // The file chooser says beside each file why it does not fit.
      const showing = form
        .problems()
        .filter(({ name, kind }) => shown.has(name) && kind !== "file");
      return new Map(
        showing.map((problem) => [
          problem.name,
          [{ kind: problem.kind, message: errorText(problem, this.rules(), this.locale) }],
        ]),
      );
    },
  );

  protected readonly own = computed(() => {
    const form = this.form();
    const fields = form.fields().filter((field) => field.kind === "own");
    return new Map(
      fields.map((field) => {
        const { name, own } = field;
        const drawing = this.kinds().find((kind) => kind.kind() === own)?.template ?? null;
        if (!drawing && isDevMode())
          throw new Error(`Nothing draws the kind "${own}" of the field "${name}"`);
        const context: JsyDescribedKindContext<JsyDescribedOwn, unknown> = {
          $implicit: field,
          value: form.values()[name],
          set: (value) => form.set(name, value),
          leave: () => form.leave(name),
          errors: this.faults().get(name) ?? [],
          controlId: form.controlId(name),
        };
        return [name, { drawing, context }];
      }),
    );
  });

  constructor() {
    let before: { readonly form: JsyDescribedForm; readonly attempts: number } | undefined;
    afterRenderEffect(() => {
      const now = { form: this.form(), attempts: this.form().attempts() };
      const last = before;
      before = now;
      if (last?.form === now.form && last.attempts !== now.attempts) untracked(() => this.lead());
    });
  }

  protected set(name: string, value: unknown) {
    this.form().set(name, value);
  }

  protected is(name: string, value: unknown) {
    return this.form().values()[name] === value;
  }

  protected chosen(name: string) {
    return this.form().values()[name] as string | null;
  }

  protected files(name: string) {
    return this.form().values()[name] as readonly File[];
  }

  protected firstOf(field: JsyDescribedChoice) {
    return field.options.find(({ disabled }) => !disabled)?.id;
  }

  private lead() {
    const [first] = this.form().problems();
    if (!first) return;
    const control = this.host.querySelector<HTMLElement>(`[id="${first.controlId}"]`);
    if (!control && isDevMode())
      throw new Error(`No control of the field "${first.name}" has the ID "controlId"`);
    control?.focus();
  }
}
