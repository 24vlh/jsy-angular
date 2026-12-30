import { type JsyOutcomeSnapshot, JsyOutcomes } from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "accept-copy",
  imports: [JsyOutcomes],
  template: `<jsy-outcomes label="Media backup" [snapshot]="result()" (acknowledgeRequested)="accepted.set(true)"/>`,
})
export class AcceptCopy {
  readonly accepted = signal(false);
  readonly result = computed<JsyOutcomeSnapshot>(() => ({
    target: "Media backup",
    attemptId: "1",
    revision: this.accepted() ? 2 : 1,
    items: [
      { id: "captions", label: "Captions", status: "Copied", tone: "positive" },
      {
        id: "cover",
        label: "Cover image",
        status: this.accepted() ? "Accepted" : "Copied",
        tone: "positive",
        evidence: "The original and the copy have 48 KB each.",
        action: this.accepted() ? undefined : "acknowledge",
      },
    ],
  }));
}
