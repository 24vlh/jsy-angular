import { type JsyAnnouncement, JsyAnnouncements, JsyButton } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

const results: readonly JsyAnnouncement[] = [
  {
    id: "save",
    title: "Report saved",
    message: "Six readings are in the morning report.",
    tone: "success",
    dismissLabel: "Dismiss",
  },
  {
    id: "export",
    title: "Export stopped",
    message: "The chart service did not respond.",
    tone: "error",
    urgency: "assertive",
    actionLabel: "Retry export",
    dismissLabel: "Dismiss",
  },
];

@Component({
  selector: "report-results",
  imports: [JsyAnnouncements, JsyButton],
  templateUrl: "./angular.html",
})
export class ReportResults {
  readonly entries = signal(results);
  readonly paused = signal(false);

  check() {
    // The sample receives the same save result twice in one batch.
    this.entries.set([...results, results[0]]);
  }

  update() {
    const reading: JsyAnnouncement = {
      id: "reading",
      title: "New reading",
      message: "North basin rose to 1.6 m.",
      duration: 8000,
      dismissLabel: "Dismiss",
    };
    this.entries.update((list) => [reading, ...list.filter((item) => item.id !== reading.id)]);
  }

  dismiss(id: string) {
    this.entries.update((list) => list.filter((item) => item.id !== id));
  }

  retry(id: string) {
    if (id !== "export") return;
    // Simulate a successful retry and give the new outcome its own identity.
    this.entries.update((list) =>
      list.map((item) =>
        item.id === id
          ? {
              id: "ready",
              title: "Export ready",
              message: "The report now includes the chart.",
              tone: "success",
              dismissLabel: "Dismiss",
            }
          : item,
      ),
    );
  }
}
