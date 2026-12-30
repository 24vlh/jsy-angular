import {
  booleanAttribute,
  Component,
  input,
  model,
  numberAttribute,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import type { JsySearchLabels } from "../labels";
import { JsySuggestionForm } from "./suggestion-form";
import type { JsySuggestion, JsySuggestionSource } from "./suggestion-state";

/** One field that finds everything. The list below it shows pages, recent searches and results. */
@Component({
  selector: "jsy-search",
  imports: [JsySuggestionForm],
  template: `
    <search>
      <form jsySuggestionForm [mode]="inline() ? 'inline' : 'field'" [label]="label()" [placeholder]="placeholder()"
        [name]="name()" [options]="options()" [source]="source()" [action]="action()" [recent]="recent()"
        [limit]="limit()" [delay]="delay()" [labels]="labels()" [(value)]="value"
        (searched)="searched.emit($event)" (chosen)="take($event)">
        <ng-content select="[jsySearchHelp]" ngProjectAs="[jsySearchHelp]"/>
      </form>
    </search>
  `,
})
export class JsySearch {
  /** Names the field, such as "Search the harbour library". */
  readonly label = input.required<string>();
  readonly value = model("");
  readonly placeholder = input("");
  /** Entries that are already here. They show before the first letter, and typing searches in them. */
  readonly options = input<readonly JsySuggestion[]>([]);
  /** Finds more entries, for example on a server. They follow the ones that are here. */
  readonly source = input<JsySuggestionSource | null>(null);
  /** The page with all results. Enter opens it with the words in the address. */
  readonly action = input<string | null>(null);
  /** The name of the words in that address. */
  readonly name = input("q");
  /** Keep the last searches on this device under this name. */
  readonly recent = input<string | null>(null);
  /** Entries of one group before "Show all". */
  readonly limit = input(4, { transform: numberAttribute });
  /** Milliseconds without a letter before "source" is asked. */
  readonly delay = input(150, { transform: numberAttribute });
  /** The list has a place of its own in the page. Nothing opens or closes. */
  readonly inline = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsySearchLabels>>({});
  readonly chosen = output<JsySuggestion>();
  /** Enter without a chosen entry. */
  readonly searched = output<string>();

  private readonly form = viewChild.required(JsySuggestionForm);

  focus(options?: FocusOptions) {
    untracked(() => this.form().focus(options));
  }

  protected take(option: JsySuggestion) {
    this.chosen.emit(option);
    option.run?.();
  }
}
