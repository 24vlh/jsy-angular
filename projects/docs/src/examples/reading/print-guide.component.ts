import { JsyReading, type JsyReadingLabels, JsyReadingSection } from "@24vlh/jsy-angular/content";
import { Component, signal } from "@angular/core";

@Component({
  selector: "print-guide",
  imports: [JsyReading, JsyReadingSection],
  templateUrl: "./print-guide.component.html",
})
export class PrintGuide {
  readonly place = signal<string | null>(null);
  readonly labels: JsyReadingLabels = {
    contents: "Print a booklet",
    back: "Contents",
    position: (n, total) => `Part ${n} of ${total}`,
    save: "Save place",
    resume: "Resume",
    read: "Read",
    progress: (n) => `${n} read`,
  };
}
