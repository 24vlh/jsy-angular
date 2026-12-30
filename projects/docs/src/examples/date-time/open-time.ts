import { JsyDateTime } from "@24vlh/jsy-angular/forms";
import { DatePipe } from "@angular/common";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "open-time",
  imports: [DatePipe, JsyDateTime],
  template: `
    <jsy-date-time label="Inspection" timeOptional [(value)]="inspection" />
    <output>{{ (inspection() | date: form()) ?? "Choose a day." }}</output>
  `,
})
export class OpenTime {
  // A day alone is a value. With a time it is 2027-05-10T09:00.
  readonly inspection = signal<string | null>("2027-05-10");
  readonly form = computed(() =>
    this.inspection()?.includes("T") ? "d MMMM y, HH:mm" : "d MMMM y, 'time open'",
  );
}
