import { JsyButton, JsyDialog, JsyDialogTitle, JsyIcon } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import core from "@24vlh/jsy-css/icons/core.json";
import { Component, inject, signal } from "@angular/core";
import { ReportPanelService } from "./report-panel.service";

@Component({
  selector: "report-panel",
  imports: [JsyButton, JsyDialog, JsyDialogTitle, JsyField, JsyFieldControl, JsyIcon],
  providers: [ReportPanelService],
  templateUrl: "./report-panel.component.html",
})
export class ReportPanel {
  readonly icons = core;
  private readonly store = inject(ReportPanelService);
  readonly saved = this.store.saved;
  readonly editing = signal(false);
  readonly reading = signal(false);
  readonly message = signal("");
  readonly tableMessage = signal("");

  pause() {
    this.editing.set(false);
    this.message.set("Draft kept until you leave this page.");
  }

  discard(form: HTMLFormElement) {
    form.reset();
    this.editing.set(false);
    this.message.set("Edits discarded.");
  }

  save(title: HTMLInputElement, area: HTMLInputElement, notes: HTMLTextAreaElement) {
    title.value = title.value.trim();
    area.value = area.value.trim();
    this.store.update(title.value, area.value, notes.value);
    this.editing.set(false);
    this.message.set("Report saved in this example.");
  }

  showTable() {
    this.tableMessage.set("");
    this.reading.set(true);
  }

  hideTable() {
    this.reading.set(false);
  }

  copyTable(table: HTMLTableElement) {
    const lines = Array.from(table.rows, (row) =>
      Array.from(row.cells, (cell) => cell.textContent).join("\t"),
    );
    return this.copy(lines.join("\n"), "Table");
  }

  async copy(text: string, label: string) {
    const status = this.reading() ? this.tableMessage : this.message;
    status.set("");
    try {
      await navigator.clipboard.writeText(text);
      status.set(`${label} copied.`);
    } catch {
      status.set("Select the text and copy it manually.");
    }
  }
}
