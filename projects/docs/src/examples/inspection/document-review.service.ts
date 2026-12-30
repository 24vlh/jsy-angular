import type {
  JsyInspectionPreview,
  JsyInspectionReport,
  JsyInspectionSnapshot,
} from "@24vlh/jsy-angular/operations";
import { computed, DestroyRef, Injectable, inject, signal } from "@angular/core";

const subject = { documentId: "basin", revision: "Revision 3" };

/** The records are invented and the timer stands for the server. No signature is verified. */
@Injectable()
export class DocumentReviewService {
  readonly certificate = signal("missing");
  readonly preview = signal<{ readonly title: string; readonly text: string } | null>(null);
  private readonly attempt = signal(1);
  private readonly running = signal(false);
  private readonly message = signal("");
  private readonly report = signal(this.read(1, false));
  private timer?: ReturnType<typeof setTimeout>;

  /** The last report stays on show while another check runs. */
  readonly snapshot = computed<JsyInspectionSnapshot>(() => ({
    ...subject,
    title: "Basin notes.pdf",
    report: this.report(),
    action: this.running()
      ? {
          kind: "running",
          attemptId: String(this.attempt()),
          label: "Cancel",
          message: "Checking again. You see the last report.",
        }
      : { kind: "check", label: "Check again", message: this.message() },
  }));

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  check() {
    this.attempt.update((attempt) => attempt + 1);
    this.running.set(true);
    this.timer = setTimeout(() => {
      if (this.certificate() === "silent")
        return this.stop("The server did not answer. This is still the last report.");
      this.report.set(this.read(this.attempt(), this.certificate() === "found"));
      this.stop("Checked just now");
    }, 3000);
  }

  cancel() {
    this.stop("Cancelled. This is still the last report.");
  }

  open({ scope, findingId }: JsyInspectionPreview) {
    const { conclusion, findings } = this.report();
    const finding = findings.find(({ id }) => id === findingId);
    this.preview.set(
      scope === "finding" && finding
        ? { title: `Signature of the ${finding.label.toLowerCase()}`, text: finding.detail }
        : { title: "Whole report", text: conclusion.label },
    );
  }

  private stop(message: string) {
    clearTimeout(this.timer);
    this.running.set(false);
    this.message.set(message);
  }

  private read(attempt: number, found: boolean): JsyInspectionReport {
    return {
      ...subject,
      attemptId: String(attempt),
      previewLabel: "Preview the report",
      conclusion: {
        label: found ? "The text changed after signing" : "Two signatures need attention",
        tone: "warning",
      },
      findings: [
        {
          id: "author",
          label: "Author",
          status: { label: "Valid", tone: "positive" },
          detail: "This signature covers revision 1. Two revisions came later.",
          evidence: [{ label: "Covers", value: "Revision 1" }],
          help: "A signature says nothing about text that was added after it.",
          previewLabel: "Preview the signature",
        },
        {
          id: "editor",
          label: "Editor",
          status: found
            ? { label: "Valid", tone: "positive" }
            : { label: "No certificate", tone: "warning" },
          detail: found
            ? "This signature covers revision 2."
            : "The certificate for revision 2 is missing, so nobody can check this signature.",
          evidence: [
            { label: "Covers", value: "Revision 2" },
            { label: "Certificate", value: found ? "Tide house 2026" : "Missing" },
          ],
          previewLabel: "Preview the signature",
        },
        {
          id: "reviewer",
          label: "Reviewer",
          status: { label: "Broken", tone: "negative" },
          detail:
            "The text changed after this signature. Compare it with the copy of the reviewer.",
          evidence: [{ label: "Covers", value: "Revision 3, before the change" }],
          previewLabel: "Preview the signature",
        },
      ],
    };
  }
}
