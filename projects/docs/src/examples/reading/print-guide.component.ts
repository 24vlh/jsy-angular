import { JsyReading, JsyReadingSection } from "@24vlh/jsy-angular/content";
import { Component, signal } from "@angular/core";

@Component({
  selector: "print-guide",
  imports: [JsyReading, JsyReadingSection],
  templateUrl: "./print-guide.component.html",
})
export class PrintGuide {
  readonly place = signal<string | null>(null);
}
