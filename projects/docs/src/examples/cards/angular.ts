import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import { Component, signal } from "@angular/core";

@Component({
  selector: "report-panel",
  imports: [JsyButton, JsyDialog, JsyField, JsyFieldControl],
  templateUrl: "./angular.html",
})
export class ReportPanel {
  readonly saved = signal({ title: "Morning report", area: "Harbour", notes: "Calm water" });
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
    this.saved.set({ title: title.value, area: area.value, notes: notes.value });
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
