import { JsyButton } from "@24vlh/jsy-angular";
import { type JsyPage, pageHead } from "@24vlh/jsy-angular/site";
import { DOCUMENT } from "@angular/common";
import { afterRenderEffect, Component, inject, signal } from "@angular/core";

const reports: readonly JsyPage[] = [
  {
    title: "North basin in October",
    description: "Tides, wind and the two days without readings.",
    address: "https://example.org/reports/north-october",
    type: "article",
  },
  { title: "Draft for November", address: "https://example.org/reports/draft", hidden: true },
];

@Component({
  selector: "report-head",
  imports: [JsyButton],
  templateUrl: "./report-head.component.html",
})
export class ReportHead {
  readonly reports = reports;
  readonly report = signal<JsyPage | null>(null);
  readonly title = signal("");
  readonly tags = signal<readonly string[]>([]);

  constructor() {
    const document = inject(DOCUMENT);
    // Null leaves the head as it is, for example while a report loads.
    pageHead(() => this.report());
    afterRenderEffect(() => {
      if (!this.report()) return;
      this.title.set(document.title);
      const tags = document.head.querySelectorAll("[data-jsy-head]");
      this.tags.set(Array.from(tags, (tag) => tag.outerHTML.replace(' data-jsy-head=""', "")));
    });
  }
}
