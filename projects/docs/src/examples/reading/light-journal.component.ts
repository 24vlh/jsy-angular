import { JsyButton } from "@24vlh/jsy-angular";
import { JsyReading, type JsyReadingLabels, JsyReadingSection } from "@24vlh/jsy-angular/content";
import { Component, inject } from "@angular/core";
import { LightJournalService } from "./light-journal.service";

@Component({
  selector: "light-journal",
  imports: [JsyButton, JsyReading, JsyReadingSection],
  templateUrl: "./light-journal.component.html",
})
export class LightJournal {
  readonly journal = inject(LightJournalService);
  readonly labels: JsyReadingLabels = {
    contents: "In this story",
    back: "Back to contents",
    position: (n, total) => `Section ${n} of ${total}`,
    read: "Read",
    progress: (n) => `${n} read`,
    save: "Save place",
    resume: "Resume",
  };
}
