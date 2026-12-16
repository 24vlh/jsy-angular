import { JsyButton } from "@24vlh/jsy-angular";
import { JsyDateTime, type JsyDateTimeParts } from "@24vlh/jsy-angular/forms";
import { Component, type OnDestroy, signal } from "@angular/core";

@Component({
  selector: "visit-editor",
  imports: [JsyButton, JsyDateTime],
  templateUrl: "./angular.html",
})
export class VisitEditor implements OnDestroy {
  readonly saved = signal<JsyDateTimeParts | null>(null);
  readonly checking = signal(false);
  readonly dateError = signal<string | null>(null);
  readonly timeError = signal<string | null>(null);
  private revision = 0;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  edited() {
    this.revision++;
    this.checking.set(false);
    this.dateError.set(null);
    this.timeError.set(null);
  }

  save(event: Event, visit: JsyDateTime) {
    event.preventDefault();
    if (this.checking()) return;
    this.edited();
    const { date, time, dateIssue, timeIssue } = visit.read();
    if (dateIssue || !date) this.dateError.set("Enter a complete date in June 2027.");
    if (timeIssue) this.timeError.set("Finish the time or clear it.");
    if (this.dateError()) return visit.focus("date");
    if (this.timeError()) return visit.focus("time");

    const submitted = this.revision;
    const full = date === "2027-06-12";
    this.checking.set(true);
    const timer = setTimeout(
      () => {
        this.timers.delete(timer);
        if (submitted !== this.revision) return;
        this.checking.set(false);
        const current = visit.read();
        if (
          date !== current.date ||
          time !== current.time ||
          current.dateIssue ||
          current.timeIssue
        )
          return;
        if (full) this.dateError.set("12 June is full. Choose another day.");
        else this.saved.set({ date, time });
      },
      full ? 1800 : 400,
    );
    this.timers.add(timer);
  }

  ngOnDestroy() {
    for (const timer of this.timers) clearTimeout(timer);
  }
}
