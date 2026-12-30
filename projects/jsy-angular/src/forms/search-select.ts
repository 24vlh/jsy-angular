import {
  ChangeDetectorRef,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectLabels, type JsySearchSelectLabels } from "../labels";
import { JsyField } from "./field";
import type { JsySearchSource } from "./option-list";
import { JsyPicker, SEARCH_WORDS } from "./picker";
import type { JsySearchOption } from "./search-state";
import { JsyValueControl } from "./value-control";

/**
 * One choice out of a long list. The value is the ID of the option.
 * Your own buttons between the tags stand in one row with Clear.
 */
@Component({
  selector: "jsy-search-select",
  imports: [JsyButton, JsyField, JsyPicker],
  host: { class: "jsy-stack jsy-stack--tight" },
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [warning]="warning()"
      [error]="error()" [errors]="failing()" [touched]="true" [optional]="optional()">
      <jsy-picker ngProjectAs="[jsyFieldControl]" [controlId]="controlId()" [label]="label()"
        [text]="text()" [chosen]="ids()" [options]="options()" [source]="source()"
        [disabled]="disabled()" [readonly]="readonly()" [required]="required()" [words]="words()"
        (picked)="accept($event)" (left)="leave()"/>
    </jsy-field>
    @if (name(); as name) {
      <input type="hidden" [name]="name" [value]="value() ?? ''" [disabled]="disabled()">
    }
    <div class="jsy-cluster" [hidden]="!clears() && nothing()">
      @if (clears()) {
        <button jsyButton type="button" variant="quiet" data-jsy-for="clear" (click)="clear()">{{ words().clear }}</button>
      }
      <ng-content><span #none hidden></span></ng-content>
    </div>
  `,
})
export class JsySearchSelect extends JsyValueControl {
  readonly value = model<string | null>(null);
  /** A list that is already here. The control searches in it. */
  readonly options = input<readonly JsySearchOption[]>([]);
  /** Or a function that finds options, for example on a server. */
  readonly source = input<JsySearchSource | null>(null);
  /** The option behind the first value, when "source" has to look it up. */
  readonly initial = input<JsySearchOption | null>(null);
  readonly labels = input<Partial<JsySearchSelectLabels>>({});
  /** The whole option, together with the new value. */
  readonly chosen = output<JsySearchOption | null>();

  private readonly view = inject(ChangeDetectorRef);
  protected readonly words = injectLabels("searchSelect", SEARCH_WORDS, this.labels);
  private readonly picker = viewChild.required(JsyPicker);
  protected readonly clears = computed(
    () => this.value() !== null && !this.required() && !this.disabled() && !this.readonly(),
  );
  /** Stands there while the application put no button of its own between the tags. */
  protected readonly nothing = viewChild<ElementRef>("none");
  private readonly remembered = signal<JsySearchOption | null>(null);
  protected readonly ids = computed(() => {
    const id = this.value();
    return new Set(id === null ? [] : [id]);
  });
  protected readonly text = computed(() => {
    const id = this.value();
    if (id === null) return "";
    const known = [this.remembered(), this.initial()].find((option) => option?.id === id);
    return (known ?? this.options().find((option) => option.id === id))?.label ?? id;
  });

  focus(options?: FocusOptions) {
    untracked(() => this.picker().focus(options));
  }

  reset() {
    untracked(() => {
      this.restart();
      this.close();
    });
  }

  close() {
    untracked(() => this.picker().close());
  }

  protected override broken() {
    return this.required() && this.value() === null ? [{ kind: "required" }] : [];
  }

  protected clear() {
    this.close();
    this.focus();
    this.accept(null);
  }

  protected accept(option: JsySearchOption | null) {
    this.remembered.set(option);
    this.value.set(option?.id ?? null);
    // Whoever sends the form at once sends this choice.
    this.view.detectChanges();
    this.chosen.emit(option);
  }
}
