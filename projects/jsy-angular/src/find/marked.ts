import { Component, computed, input } from "@angular/core";
import { markMatches } from "./marked-state";

/** Text with the letters that a search found. The text stays text, whatever it holds. */
@Component({
  selector: "[jsyMarked]",
  template: `@for (part of parts(); track $index) {@if (part.match) {<mark>{{ part.text }}</mark>} @else {<ng-container>{{ part.text }}</ng-container>}}`,
})
export class JsyMarked {
  readonly text = input.required<string>({ alias: "jsyMarked" });
  /** The words of the search. Accents and capitals do not matter. */
  readonly query = input.required<string>();
  protected readonly parts = computed(() => markMatches(this.text(), this.query()));
}
