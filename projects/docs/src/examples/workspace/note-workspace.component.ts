import { JsyWorkspace } from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";
@Component({
  selector: "note-workspace",
  imports: [JsyWorkspace],
  templateUrl: "./note-workspace.component.html",
})
export class NoteWorkspace {
  readonly width = signal(35);
  readonly hidden = signal(false);
  readonly note = signal("Packing");
}
