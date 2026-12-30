import { JsyButton } from "@24vlh/jsy-angular";
import { JsyDateTime } from "@24vlh/jsy-angular/forms";
import { DatePipe } from "@angular/common";
import { Component, inject, signal } from "@angular/core";
import { VisitEditorService } from "./visit-editor.service";

const SUGGESTED = "2027-06-08T09:00";

@Component({
  selector: "visit-editor",
  imports: [DatePipe, JsyButton, JsyDateTime],
  providers: [VisitEditorService],
  templateUrl: "./visit-editor.component.html",
})
export class VisitEditor {
  private readonly calendar = inject(VisitEditorService);
  readonly saved = signal<string | null>(null);
  readonly arrival = signal<string | null>(SUGGESTED);
  readonly checked = signal(false);
  readonly checking = signal(false);
  readonly error = signal<string | null>(null);
  private revision = 0;

  edited() {
    // An answer for an earlier entry no longer counts.
    this.revision++;
    this.checking.set(false);
    this.error.set(null);
  }

  restore(visit: JsyDateTime) {
    this.edited();
    this.checked.set(false);
    this.arrival.set(this.saved() ?? SUGGESTED);
    visit.reset();
  }

  async save(event: Event, visit: JsyDateTime) {
    event.preventDefault();
    const arrival = this.arrival();
    if (this.checking()) return;
    this.checked.set(true);
    if (!arrival || !visit.accepted()) return visit.focus();
    this.checking.set(true);
    const revision = this.revision;
    const free = await this.calendar.free(arrival);
    if (revision !== this.revision) return;
    this.checking.set(false);
    if (free) this.saved.set(arrival);
    else this.error.set("12 June is full. Choose another day.");
  }
}
