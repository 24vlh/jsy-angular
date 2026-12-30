import { JsyButton } from "@24vlh/jsy-angular";
import {
  formSession,
  JsyField,
  JsyFieldControl,
  JsyFormProblems,
  JsyQuantity,
  JsySaveStatus,
} from "@24vlh/jsy-angular/forms";
import { Component, inject, signal, viewChild } from "@angular/core";
import { FormField, form, max, min, required } from "@angular/forms/signals";
import { type Report, ReportStore } from "./station-report.service";

@Component({
  selector: "station-report",
  imports: [
    FormField,
    JsyButton,
    JsyField,
    JsyFieldControl,
    JsyFormProblems,
    JsyQuantity,
    JsySaveStatus,
  ],
  templateUrl: "./station-report.component.html",
  providers: [ReportStore],
})
export class StationReport {
  readonly store = inject(ReportStore);
  readonly draft = signal<Report>(this.store.read("north"));
  readonly report = form(this.draft, (path) => {
    required(path.title);
    required(path.height);
    min(path.height, 0);
    max(path.height, 9);
  });
  readonly session = formSession({
    draft: this.draft,
    save: (report, { base }) => this.store.save(report, base.revision),
  });
  readonly sent = signal(false);
  private readonly problems = viewChild.required(JsyFormProblems);

  async submit(event: Event) {
    event.preventDefault();
    this.report().markAsTouched();
    this.sent.set(true);
    if (this.report().invalid()) return this.problems().focus();
    if (await this.session.save()) this.sent.set(false);
  }

  async open(id: string) {
    if (id === this.draft().id || !(await this.session.canLeave())) return;
    this.session.load(this.store.read(id));
    this.report().reset();
    this.sent.set(false);
  }
}
