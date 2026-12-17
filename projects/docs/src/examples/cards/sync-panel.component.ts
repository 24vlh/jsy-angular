import { JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "sync-panel",
  imports: [JsyButton],
  templateUrl: "./sync-panel.component.html",
})
export class SyncPanel {
  readonly revision = signal(1);
  refresh() {
    this.revision.update((n) => n + 1);
  }
}
