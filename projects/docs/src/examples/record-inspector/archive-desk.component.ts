import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { JsyScopedSelection } from "@24vlh/jsy-angular/operations";
import { Component, inject, type OnDestroy, signal } from "@angular/core";
import { describeCounts, RecordDesk } from "./archive-desk.service";

@Component({
  selector: "archive-desk",
  imports: [JsyButton, JsyDialog, JsyField, JsyFieldControl, JsyScopedSelection],
  providers: [{ provide: RecordDesk, useFactory: () => new RecordDesk() }],
  templateUrl: "./archive-desk.component.html",
})
export class ArchiveDesk implements OnDestroy {
  readonly desk = inject(RecordDesk);
  readonly state = signal(this.desk.view());
  readonly summary = describeCounts;
  readonly reviewing = signal(false);

  constructor() {
    this.desk.changed = () => {
      this.reviewing.set(false);
      this.state.set(this.desk.view());
    };
  }

  ngOnDestroy() {
    this.desk.dispose();
  }
}
