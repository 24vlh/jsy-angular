import { JsyButton, JsyNotify, JsySelection } from "@24vlh/jsy-angular";
import {
  JsyResultWindow,
  JsySelectionBar,
  JsySelectionTable,
  JsySelectRow,
  JsySelectShown,
  JsySort,
  type JsySortState,
} from "@24vlh/jsy-angular/data";
import { Component, computed, inject, signal } from "@angular/core";
import { Reports } from "./report-desk.service";

@Component({
  selector: "report-desk",
  imports: [
    JsyButton,
    JsyResultWindow,
    JsySelectionBar,
    JsySelectionTable,
    JsySelectRow,
    JsySelectShown,
    JsySort,
  ],
  providers: [Reports],
  templateUrl: "./report-desk.component.html",
})
export class ReportDesk {
  readonly reports = inject(Reports);
  private readonly notify = inject(JsyNotify);
  readonly page = signal(1);
  readonly sort = signal<JsySortState | null>(null);
  readonly chosen = signal(JsySelection.none);
  readonly rows = computed(() => this.reports.page(this.page(), this.sort()));

  check() {
    const count = this.reports.check(this.chosen());
    this.notify.show(count === 1 ? "1 report checked" : `${count} reports checked`);
    this.chosen.set(JsySelection.none);
  }

  remove() {
    const chosen = this.chosen();
    const { count, undo } = this.reports.remove(chosen);
    this.chosen.set(JsySelection.none);
    this.page.set(1);
    this.notify.show({
      title: count === 1 ? "1 report deleted" : `${count} reports deleted`,
      action: { label: "Undo", run: undo },
    });
  }
}
