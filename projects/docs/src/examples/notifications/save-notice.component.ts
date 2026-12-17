import { type JsyAnnouncement, JsyAnnouncements, JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";
@Component({
  selector: "save-notice",
  imports: [JsyAnnouncements, JsyButton],
  templateUrl: "./save-notice.component.html",
})
export class SaveNotice {
  readonly messages = signal<readonly JsyAnnouncement[]>([]);
  private revision = 0;
  save() {
    const id = String(++this.revision);
    this.messages.set([
      { id, title: "Draft saved", message: `Revision ${id}`, dismissLabel: "Dismiss save" },
    ]);
  }
}
