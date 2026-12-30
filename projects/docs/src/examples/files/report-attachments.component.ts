import { JsyButton, JsyIcon } from "@24vlh/jsy-angular";
import { JsyFileChooser } from "@24vlh/jsy-angular/forms";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, inject, signal } from "@angular/core";
import { ReportAttachmentsService } from "./report-attachments.service";

@Component({
  selector: "report-attachments",
  imports: [JsyButton, JsyFileChooser, JsyIcon],
  providers: [ReportAttachmentsService],
  templateUrl: "./report-attachments.component.html",
})
export class ReportAttachments {
  readonly icons = core;
  readonly store = inject(ReportAttachmentsService);
  readonly files = signal<readonly File[]>([]);
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal("");

  add(files: readonly File[]) {
    this.error.set(null);
    this.files.update((now) => [...now, ...files]);
  }

  async send(event: Event, chooser: JsyFileChooser) {
    event.preventDefault();
    if (this.sending()) return;
    if (!this.files().length || !chooser.accepted()) {
      this.error.set(
        this.files().length ? "Remove the files that do not fit." : "Choose at least one file.",
      );
      return chooser.focus();
    }
    this.sending.set(true);
    const count = await this.store.send(this.files());
    this.sending.set(false);
    this.files.set([]);
    this.message.set(count === 1 ? "1 file sent." : `${count} files sent.`);
  }
}
