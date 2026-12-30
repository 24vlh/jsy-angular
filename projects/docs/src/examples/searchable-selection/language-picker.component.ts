import { JsySearchSelect } from "@24vlh/jsy-angular/forms";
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
  readonly value = signal<string | null>(null);
}
