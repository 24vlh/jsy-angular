import { JsyButton, JsyNotify } from "@24vlh/jsy-angular";
import { Component, inject, signal } from "@angular/core";

@Component({
  selector: "archive-report",
  imports: [JsyButton],
  template: `
    <div class="jsy-cluster">
      <button jsyButton type="button" [softDisabled]="archived()" (click)="archive()">Archive the report</button>
      <output>{{ archived() ? "In the archive" : "On the desk" }}</output>
    </div>
  `,
})
export class ArchiveReport {
  private readonly notify = inject(JsyNotify);
  readonly archived = signal(false);

  archive() {
    this.archived.set(true);
    this.notify.show({
      title: "Report archived",
      action: { label: "Undo", run: () => this.archived.set(false) },
    });
  }
}
