import { JsyButton } from "@24vlh/jsy-angular";
import {
  JsyConsent,
  JsyConsentNotice,
  JsyConsentOpen,
  JsyIfAllowed,
} from "@24vlh/jsy-angular/consent";
import { Component, inject } from "@angular/core";
import { VisitCounter } from "./harbour-journal.service";

@Component({
  selector: "harbour-journal",
  imports: [JsyButton, JsyConsentNotice, JsyConsentOpen, JsyIfAllowed],
  providers: [VisitCounter],
  templateUrl: "./harbour-journal.component.html",
})
export class HarbourJournal {
  readonly consent = inject(JsyConsent);
  readonly counter = inject(VisitCounter);
  readonly words = {
    title: "May we count visits and load films?",
    message: "Both send something about you to others. The journal works the same if you refuse.",
  };
}
