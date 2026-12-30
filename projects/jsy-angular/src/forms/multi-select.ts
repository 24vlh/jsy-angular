import {
  ChangeDetectorRef,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { injectLabels, type JsyMultiSelectLabels } from "../labels";
import { JsyField } from "./field";
import type { JsySearchSource } from "./option-list";
import { JsyPicker, SEARCH_WORDS } from "./picker";
import type { JsySearchOption } from "./search-state";
import { JsyValueControl, optionalNumber } from "./value-control";

const ENGLISH: JsyMultiSelectLabels = {
  ...SEARCH_WORDS,
  chosen: (label) => `${label}, chosen`,
  remove: (option) => `Remove ${option}`,
  added: (option) => `${option} added.`,
  removed: (option) => `${option} removed.`,
  full: (limit) => `You can choose ${limit}. Remove one to choose another.`,
};

/** Several choices out of a long list, such as in a filter. The value holds the IDs in the order of choosing. */
@Component({
  selector: "jsy-multi-select",
  imports: [JsyField, JsyPicker],
  host: { class: "jsy-stack jsy-stack--tight" },
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [warning]="warning()"
      [error]="error()" [errors]="failing()" [touched]="true" [optional]="optional()">
      <jsy-picker ngProjectAs="[jsyFieldControl]" [multiple]="true" [controlId]="controlId()" [label]="label()"
        [placeholder]="placeholder()" [chosen]="ids()" [full]="full()" [note]="note()"
        [options]="options()" [source]="source()" [disabled]="disabled()" [readonly]="readonly()"
        [required]="required() && !ids().size" [words]="words()" (picked)="toggle($event)" (left)="leave()"/>
    </jsy-field>
    @if (picks().length) {
      <div #chips class="jsy-cluster" role="group" [attr.aria-label]="words().chosen(label())">
        @for (pick of picks(); track pick.id) {
          @if (disabled() || readonly()) {
            <span class="jsy-chip">{{ pick.label }}</span>
          } @else {
            <button type="button" class="jsy-chip" [attr.aria-label]="words().remove(pick.label)"
              (click)="remove(pick)">{{ pick.label }}</button>
          }
        }
      </div>
    }
    @if (name(); as name) {
      @for (id of ids(); track id) {
        <input type="hidden" [name]="name" [value]="id" [disabled]="disabled()">
      }
    }
    <span class="jsy-sr-only" role="status">{{ change() }}</span>
  `,
})
export class JsyMultiSelect extends JsyValueControl {
  readonly value = model<readonly string[]>([]);
  /** A list that is already here. The control searches in it. */
  readonly options = input<readonly JsySearchOption[]>([]);
  /** Or a function that finds options, for example on a server. */
  readonly source = input<JsySearchSource | null>(null);
  /** The options behind the first values, when "source" has to look them up. */
  readonly initial = input<readonly JsySearchOption[]>([]);
  /** The most options that fit. The rule of the same name in Signal Forms sets it too. */
  readonly maxLength = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  readonly placeholder = input<string | null>(null);
  readonly labels = input<Partial<JsyMultiSelectLabels>>({});

  protected readonly words = injectLabels("multiSelect", ENGLISH, this.labels);
  private readonly view = inject(ChangeDetectorRef);
  private readonly picker = viewChild.required(JsyPicker);
  private readonly chips = viewChild<ElementRef<HTMLElement>>("chips");
  private readonly remembered = signal<readonly JsySearchOption[]>([]);
  protected readonly change = signal("");
  protected readonly ids = computed(() => new Set(this.value()));
  protected readonly full = computed(() => {
    const limit = this.maxLength();
    return limit !== undefined && this.ids().size >= limit;
  });
  protected readonly note = computed(() =>
    this.full() ? this.words().full(this.maxLength() ?? 0) : null,
  );
  protected readonly picks = computed(() => {
    const known = new Map(
      [...this.options(), ...this.initial(), ...this.remembered()].map((option) => [
        option.id,
        option,
      ]),
    );
    return Array.from(this.ids(), (id) => known.get(id) ?? { id, label: id });
  });

  focus(options?: FocusOptions) {
    untracked(() => this.picker().focus(options));
  }

  reset() {
    untracked(() => {
      this.restart();
      this.change.set("");
      this.picker().close();
    });
  }

  protected override broken() {
    return this.required() && !this.ids().size ? [{ kind: "required" }] : [];
  }

  protected toggle(option: JsySearchOption) {
    const chosen = !this.ids().has(option.id);
    this.remembered.update((known) => [...known.filter(({ id }) => id !== option.id), option]);
    this.value.set(
      chosen ? [...this.ids(), option.id] : [...this.ids()].filter((id) => id !== option.id),
    );
    const words = this.words();
    const change = chosen ? words.added(option.label) : words.removed(option.label);
    this.change.set([change, this.note()].filter(Boolean).join(" "));
    // Whoever sends the form at once sends this choice.
    this.view.detectChanges();
  }

  protected remove(option: JsySearchOption) {
    // Two quick presses can meet a button that the last one has taken away already.
    this.view.detectChanges();
    const index = this.picks().findIndex(({ id }) => id === option.id);
    if (index < 0) return this.focus();
    const chips = this.chips()?.nativeElement.querySelectorAll<HTMLElement>("button") ?? [];
    // Move the focus first, or it would fall to the page with the button.
    (chips[index + 1] ?? chips[index - 1] ?? this.picker()).focus();
    this.toggle(option);
  }
}
