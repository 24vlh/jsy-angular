import { JsyInspection, type JsyInspectionSnapshot } from "@24vlh/jsy-angular/operations";
import { Component } from "@angular/core";

@Component({
  selector: "backup-check",
  imports: [JsyInspection],
  template: `<jsy-inspection [snapshot]="snapshot"/>`,
})
export class BackupCheck {
  private readonly backup = { documentId: "archive", revision: "Night of 4 May" };
  readonly snapshot: JsyInspectionSnapshot = {
    ...this.backup,
    title: "Backup",
    report: {
      ...this.backup,
      attemptId: "1",
      conclusion: { label: "Complete, but never restored", tone: "warning" },
      findings: [
        {
          id: "copy",
          label: "Copy",
          status: { label: "Complete", tone: "positive" },
          detail: "The backup holds all 18 files.",
          evidence: [{ label: "Files", value: "18 of 18" }],
        },
        {
          id: "restore",
          label: "Restore",
          status: { label: "Not tried", tone: "warning" },
          detail: "Open a restored copy before you rely on this backup.",
          evidence: [{ label: "Last attempt", value: "11 January" }],
        },
      ],
    },
  };
}
