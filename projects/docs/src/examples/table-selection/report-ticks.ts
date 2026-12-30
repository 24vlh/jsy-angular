import { JsyButton, JsySelection } from "@24vlh/jsy-angular";
import {
  JsySelectionBar,
  JsySelectionTable,
  JsySelectRow,
  JsySelectShown,
} from "@24vlh/jsy-angular/data";
import { Component, signal } from "@angular/core";

@Component({
  selector: "report-ticks",
  imports: [JsyButton, JsySelectionBar, JsySelectionTable, JsySelectRow, JsySelectShown],
  template: `
    <div class="jsy-selection">
      <table class="jsy-table" [(jsySelection)]="chosen">
        <thead><tr><th jsySelectShown></th><th scope="col">Report</th></tr></thead>
        <tbody>
          @for (name of reports(); track name) {
            <tr><td [jsySelectRow]="name" [label]="name"></td><th scope="row">{{ name }}</th></tr>
          }
        </tbody>
      </table>
      <section jsySelectionBar label="Selected reports" [(selection)]="chosen">
        <button jsyButton type="button" (click)="remove()">Delete</button>
      </section>
    </div>
  `,
})
export class ReportTicks {
  readonly chosen = signal(JsySelection.none);
  readonly reports = signal(["Morning report", "Noon report", "Evening report"]);

  remove() {
    this.reports.update((reports) => reports.filter((name) => !this.chosen().has(name)));
    this.chosen.set(JsySelection.none);
  }
}
