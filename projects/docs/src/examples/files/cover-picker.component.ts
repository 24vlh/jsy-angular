import { JsyFileChooser } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "cover-picker",
  imports: [JsyFileChooser],
  templateUrl: "./cover-picker.component.html",
})
export class CoverPicker {
  readonly files = signal<readonly File[]>([]);
}
