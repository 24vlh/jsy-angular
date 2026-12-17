import { JsyButton } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "folder-name",
  imports: [JsyButton, JsyField, JsyFieldControl],
  templateUrl: "./folder-name.component.html",
})
export class FolderName {
  readonly error = signal<string | null>(null);
  readonly created = signal("");
  save(event: Event, field: HTMLInputElement) {
    event.preventDefault();
    const name = field.value.trim();
    this.created.set(name);
    this.error.set(name ? null : "Enter a folder name.");
    if (!name) field.focus();
  }
}
