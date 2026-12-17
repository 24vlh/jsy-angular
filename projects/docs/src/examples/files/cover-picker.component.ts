import { JsyFileChooser, type JsyFileItem } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";
@Component({
  selector: "cover-picker",
  imports: [JsyFileChooser],
  templateUrl: "./cover-picker.component.html",
})
export class CoverPicker {
  readonly files = signal<JsyFileItem[]>([]);
  readonly error = signal<string | null>(null);
  choose(files: readonly File[]) {
    const file = files[0];
    if (files.length !== 1 || !file?.type.startsWith("image/")) {
      this.error.set("Choose one image.");
      return;
    }
    this.error.set(null);
    this.files.set([{ id: "cover", name: file.name, sizeLabel: `${file.size} bytes` }]);
  }
}
