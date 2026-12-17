import { JsyButton } from "@24vlh/jsy-angular";
import {
  JsyInspection,
  type JsyInspectionSelection,
  type JsyInspectionSnapshot,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "device-check",
  imports: [JsyButton, JsyInspection],
  template: `
    <div class="jsy-stack">
      <jsy-inspection idPrefix="device-diagnostics" [snapshot]="snapshot()" [labels]="labels"
        (findingRequested)="inspect($event)"/>
      <div class="jsy-cluster">
        <button type="button" jsyButton (click)="toggle()">{{resolved() ? 'Repeat outage' : 'Reconnect drive'}}</button>
        <span role="status">{{note()}}</span>
      </div>
    </div>
  `,
})
export class DeviceCheck {
  readonly labels = {
    list: "Findings",
    detail: "Finding details",
    width: "List width",
    reset: "Reset width",
    hide: "Hide list",
    show: "Show list",
    back: "Back to list",
    previous: "Previous",
    next: "Next",
    empty: "No findings to inspect.",
    evidence: "Supporting evidence",
    help: "Help",
    close: "Close",
  };
  readonly note = signal("");
  private readonly run = signal(1);
  readonly resolved = computed(() => this.run() % 2 === 0);
  readonly snapshot = computed<JsyInspectionSnapshot>(() => {
    const device = { documentId: "desk", revision: "Station 2" };
    const items = [
      {
        id: "drive",
        label: "Drive",
        status: { label: "Offline", tone: "negative" as const },
        detail: "Reconnect the archive drive before writing.",
      },
      {
        id: "clock",
        label: "Clock",
        status: { label: "Drift", tone: "warning" as const },
        detail: "The clock is three minutes behind. Check the time source.",
      },
    ];
    return {
      ...device,
      title: "Storage diagnostics",
      report: {
        ...device,
        attemptId: String(this.run()),
        conclusion: {
          label: this.resolved() ? "One warning remains" : "Two checks need attention",
          tone: "warning",
        },
        findings: this.resolved() ? items.slice(1) : items,
      },
    };
  });
  inspect(request: JsyInspectionSelection) {
    const report = this.snapshot().report;
    if (
      !report ||
      request.attemptId !== report.attemptId ||
      request.documentId !== report.documentId ||
      request.revision !== report.revision
    )
      return;
    this.note.set(
      request.findingId === "clock" ? "Time source · 09:16 UTC" : "Last connection · 08:42 UTC",
    );
  }
  toggle() {
    this.note.set("");
    this.run.update((value) => value + 1);
  }
}
