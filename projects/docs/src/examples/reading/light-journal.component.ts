import { JsyButton, JsyPopover } from "@24vlh/jsy-angular";
import { JsyReading, JsyReadingSection } from "@24vlh/jsy-angular/content";
import { Component, inject } from "@angular/core";
import { LightJournalService } from "./light-journal.service";

@Component({
  selector: "light-journal",
  imports: [JsyButton, JsyPopover, JsyReading, JsyReadingSection],
  templateUrl: "./light-journal.component.html",
})
export class LightJournal {
  readonly journal = inject(LightJournalService);
}
