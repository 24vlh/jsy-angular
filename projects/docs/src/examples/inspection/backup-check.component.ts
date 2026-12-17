import { JsyInspection, type JsyInspectionSnapshot } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "backup-check",
  imports: [JsyInspection],
  templateUrl: "./backup-check.component.html",
})
export class BackupCheck {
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
  private readonly subject = { documentId: "archive", title: "Nightly backup", revision: "Run 42" };
  readonly snapshot: JsyInspectionSnapshot = {
    ...this.subject,
    report: {
      ...this.subject,
      attemptId: "scan-1",
      conclusion: { label: "Review needed · Restore untested", tone: "warning" },
      findings: [
        {
          id: "copy",
          label: "Copy",
          status: { label: "Passed", tone: "positive" },
          detail: "The backup contains all 18 files.",
          evidence: [{ label: "Files copied", value: "18 of 18" }],
        },
        {
          id: "restore",
          label: "Restore",
          status: { label: "Pending", tone: "warning" },
          detail: "Open a test copy before relying on the backup.",
          evidence: [{ label: "Last restore test", value: "Run 39" }],
        },
      ],
    },
  };
}
