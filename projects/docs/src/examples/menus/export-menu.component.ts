import { JsyMenuButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "export-menu",
  imports: [JsyMenuButton],
  templateUrl: "./export-menu.component.html",
})
export class ExportMenu {
  readonly format = signal("csv");
  readonly formats = [
    { id: "csv", label: "Spreadsheet" },
    { id: "txt", label: "Text" },
  ];
}
