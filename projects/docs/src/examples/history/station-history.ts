import { JsyActivity, type JsyActivityEntry } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "station-history",
  imports: [JsyActivity],
  template: `<jsy-activity [entries]="entries" timeZone="Europe/Lisbon"/>`,
})
export class StationHistory {
  readonly entries: readonly JsyActivityEntry[] = [
    {
      id: "4",
      time: "2027-05-14T09:42:00Z",
      by: { name: "Mara Oduya" },
      what: ["changed ", { label: "North basin", href: "/metrics" }],
      changes: [
        { label: "Interval", before: "10 minutes", after: "5 minutes" },
        { label: "Contact", after: "Harbour office" },
      ],
    },
    {
      id: "3",
      time: "2027-05-14T07:05:00Z",
      by: { program: "Night copy" },
      what: "stopped before the end",
      problem: "The disk of the gateway is full.",
      changes: [{ label: "Copied", value: "412 of 900 files" }],
    },
    {
      id: "2",
      time: "2027-05-13T22:50:00Z",
      by: { name: "Tomas Lind" },
      what: "renewed the access of the gateway",
      changes: [{ label: "Password", secret: true }],
    },
    { id: "1", time: "2027-05-13T18:20:00Z", by: null, what: "opened the lid of the gauge" },
  ];
}
