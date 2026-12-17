import {
  type JsySearchChoice,
  type JsySearchOption,
  type JsySearchQuery,
  type JsySearchResults,
  JsySearchSelect,
} from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "language-picker",
  imports: [JsySearchSelect],
  templateUrl: "./language-picker.component.html",
})
export class LanguagePicker {
  readonly languages = [
    { id: "en", label: "English" },
    { id: "fr", label: "French" },
    { id: "es", label: "Spanish" },
  ];
  readonly value = signal<JsySearchOption | null>(null);
  readonly matches = signal<JsySearchResults | null>(null);
  find({ query, resultId }: JsySearchQuery) {
    const options = this.languages.filter((item) =>
      item.label.toLowerCase().includes(query.trim().toLowerCase()),
    );
    this.matches.set({ resultId, options, status: `${options.length} matches` });
  }
  choose({ id, resultId }: JsySearchChoice) {
    const list = this.matches();
    if (list?.resultId === resultId)
      this.value.set(list.options.find((item) => item.id === id) ?? null);
  }
}
