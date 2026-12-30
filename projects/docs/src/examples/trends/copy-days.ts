import { type JsyDay, JsyDays } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "copy-days",
  imports: [JsyDays],
  template: `<jsy-days label="Copies in the last two weeks" [days]="days"/>`,
})
export class CopyDays {
  readonly days: readonly JsyDay[] = [
    { date: "2026-05-01", tone: "positive", text: "Copied" },
    { date: "2026-05-02", tone: "positive", text: "Copied" },
    { date: "2026-05-03", text: "Sunday, no copy planned" },
    { date: "2026-05-04", tone: "positive", text: "Copied" },
    { date: "2026-05-05", tone: "warning", text: "Copied after a second attempt" },
    { date: "2026-05-06", tone: "positive", text: "Copied" },
    { date: "2026-05-07", tone: "negative", text: "Failed, the disk was full" },
    { date: "2026-05-08", tone: "positive", text: "Copied" },
    { date: "2026-05-09", tone: "positive", text: "Copied" },
    { date: "2026-05-10", text: "Sunday, no copy planned" },
    { date: "2026-05-11", tone: "positive", text: "Copied" },
    { date: "2026-05-12", tone: "positive", text: "Copied" },
    { date: "2026-05-13", tone: "positive", text: "Copied" },
    { date: "2026-05-14", tone: "positive", text: "Copied" },
  ];
}
