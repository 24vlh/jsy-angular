import type {
  JsyInspectionFinding,
  JsyInspectionKey,
  JsyInspectionPreview,
  JsyInspectionReport,
  JsyInspectionSnapshot,
} from "@24vlh/jsy-angular/operations";
import { DestroyRef, Injectable, inject, signal } from "@angular/core";

type Policy = "Revision and certificate" | "Revision only";
type Reply =
  | "Sample results"
  | "Updated certificate"
  | "No signatures"
  | "Incomplete check"
  | "Unreadable document"
  | "Timeout"
  | "Hold reply";
type Pending = JsyInspectionKey & { policy: Policy; reply: Reply };
type Preview = { title: string; text: string; request: JsyInspectionPreview };

@Injectable()
export class DocumentReviewService {
  private sequence = 0;
  private checkTimer?: ReturnType<typeof setTimeout>;
  private saveTimer?: ReturnType<typeof setTimeout>;
  readonly policies: readonly Policy[] = ["Revision and certificate", "Revision only"];
  readonly replies: readonly Reply[] = [
    "Sample results",
    "Updated certificate",
    "No signatures",
    "Incomplete check",
    "Unreadable document",
    "Timeout",
    "Hold reply",
  ];
  readonly policy = signal<Policy>(this.policies[0]);
  readonly reply = signal<Reply>(this.replies[0]);
  readonly held = signal<Pending | null>(null);
  readonly notice = signal("");
  readonly fileError = signal("");
  readonly view = signal<Preview | null>(null);
  readonly name = signal("");
  readonly receipt = signal("");
  readonly saving = signal(false);
  readonly snapshot = signal<JsyInspectionSnapshot>(this.sample("basin"));

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.checkTimer);
      clearTimeout(this.saveTimer);
    });
  }

  private sample(documentId: "basin" | "pier"): JsyInspectionSnapshot {
    const basin = documentId === "basin";
    const title = basin ? "Basin notes.pdf" : "Pier plan.pdf";
    const revision = basin ? "Revision 3" : "Revision 1";
    const report = this.report({
      documentId,
      revision,
      attemptId: String(++this.sequence),
      policy: this.policies[0],
      reply: "Sample results",
    });
    return { documentId, revision, title, report, action: { kind: "check", label: "Check again" } };
  }

  replace(id: "basin" | "pier") {
    this.reset();
    this.snapshot.set(this.sample(id));
  }

  choose(files: readonly File[]) {
    const [file] = files;
    if (files.length !== 1 || !file.size || !/\.pdf$/i.test(file.name)) {
      this.fileError.set("Choose one non-empty PDF. The current report is unchanged.");
      return;
    }
    this.reset();
    // Never use a real filename as an identity or imply that a file was verified.
    this.snapshot.set({
      documentId: `local-${++this.sequence}`,
      revision: "Local selection",
      title: file.name,
      report: null,
      action: {
        kind: "check",
        label: "Return to sample",
        message: "Name only. No inspection was performed.",
      },
    });
  }

  private reset() {
    this.closePreview();
    clearTimeout(this.checkTimer);
    this.policy.set(this.policies[0]);
    this.reply.set(this.replies[0]);
    this.fileError.set("");
    this.notice.set("");
  }

  check(request: { documentId: string; revision: string; attemptId: string | null }) {
    const subject = this.snapshot();
    if (
      subject.action?.kind !== "check" ||
      request.documentId !== subject.documentId ||
      request.revision !== subject.revision ||
      request.attemptId !== (subject.report?.attemptId ?? null)
    )
      return;
    if (subject.documentId.startsWith("local-")) {
      this.replace("basin");
      return;
    }
    this.closePreview();
    this.notice.set("");
    const pending: Pending = {
      ...request,
      attemptId: String(++this.sequence),
      policy: this.policy(),
      reply: this.reply(),
    };
    const hold = pending.reply === "Hold reply";
    if (hold && this.held()) return;
    const message = "Checking again. Showing the previous report.";
    this.snapshot.set({
      ...subject,
      action: { kind: "running", label: "Cancel", message, attemptId: pending.attemptId },
    });
    if (hold) {
      this.held.set(pending);
      this.reply.set("Sample results");
    } else {
      this.checkTimer = setTimeout(() => this.finish(pending), 800);
    }
  }

  private matches(key: JsyInspectionKey) {
    const subject = this.snapshot();
    return (
      subject.documentId === key.documentId &&
      subject.revision === key.revision &&
      subject.action?.kind === "running" &&
      subject.action.attemptId === key.attemptId
    );
  }

  cancel(key: JsyInspectionKey) {
    if (!this.matches(key)) return;
    clearTimeout(this.checkTimer);
    this.stop("Check cancelled.");
  }

  release() {
    const attempt = this.held();
    this.held.set(null);
    if (attempt) {
      if (this.matches(attempt)) this.notice.set("Held reply received.");
      this.finish(attempt);
    }
  }

  private stop(message: string) {
    const subject = this.snapshot();
    const retained = subject.report ? " Previous report retained." : " No report available.";
    this.snapshot.set({
      ...subject,
      action: { kind: "check", label: "Retry", message: message + retained },
    });
    this.reply.set("Sample results");
  }

  private finish(attempt: Pending) {
    if (!this.matches(attempt)) {
      this.notice.set("Late reply ignored. Its check is no longer active.");
      return;
    }
    if (attempt.reply === "Timeout") return this.stop("Check timed out.");
    if (attempt.reply === "Unreadable document") return this.stop("The sample could not be read.");
    if (attempt.reply === "Incomplete check") return this.stop("Check incomplete.");
    this.snapshot.set({
      ...this.snapshot(),
      report: this.report(attempt),
      action: { kind: "check", label: "Check again", message: `Completed · ${attempt.policy}` },
    });
  }

  private report({ documentId, revision, attemptId, policy, reply }: Pending): JsyInspectionReport {
    const single = documentId === "pier";
    const key = { documentId, revision, attemptId };
    if (reply === "No signatures")
      return { ...key, conclusion: { label: "No signatures found" }, findings: [] };
    const updated = reply === "Updated certificate";
    const missing = !updated && policy === "Revision and certificate";
    const findings: JsyInspectionFinding[] = [
      {
        id: "author",
        label: "Author",
        status: { label: "Passed", tone: "positive" },
        detail: single
          ? "The example covers the only revision."
          : "Only revision 1 is covered. Two later revisions still need review.",
        help: "Read the covered revision before relying on a finding. The conclusion above applies to the whole sample.",
      },
    ];
    if (!single)
      findings.push(
        {
          id: "editor",
          label: "Editor",
          status: missing
            ? { label: "Missing evidence", tone: "warning" }
            : { label: "Passed", tone: "positive" },
          detail: missing
            ? "The certificate for revision 2 is unavailable. Try Updated certificate."
            : policy === "Revision only"
              ? "Revision 2 matched. The certificate was outside this check."
              : "The replacement certificate is available for revision 2.",
          help: "The revision and certificate checks have separate scopes. Review the policy recorded with the finding.",
        },
        {
          id: "reviewer",
          label: "Reviewer",
          status: { label: "Changed", tone: "negative" },
          detail:
            "The sample text changed after the third signature. Compare the latest revision with the reviewed copy.",
        },
      );
    return {
      ...key,
      previewLabel: "Preview report",
      conclusion: single
        ? { label: "Sample passed · One revision", tone: "positive" }
        : {
            label: missing
              ? "Review needed · Missing certificate and changed text"
              : "Review needed · Changed text",
            tone: "warning",
          },
      findings: findings.map((item, index) => {
        const certificate = index === 1 && !updated ? null : `Sample ${index + 1}`;
        return {
          ...item,
          previewLabel: "Preview signature",
          evidencePreviewLabel: certificate ? "Preview certificate" : undefined,
          evidence: [
            { label: "Covered version", value: `Revision ${index + 1}` },
            { label: "Recorded time", value: ["09:15 UTC", "10:20 UTC", "11:40 UTC"][index] },
            { label: "Certificate", value: certificate ?? "Unavailable" },
            { label: "Policy", value: policy },
          ],
        };
      }),
    };
  }

  preview(request: JsyInspectionPreview) {
    const { report, action } = this.snapshot();
    if (
      !report ||
      action?.kind === "running" ||
      report.documentId !== request.documentId ||
      report.revision !== request.revision ||
      report.attemptId !== request.attemptId
    )
      return;
    const item = report.findings.find((row) => row.id === request.findingId);
    let title = "Whole report";
    let text = report.findings.map((row) => `${row.label} · ${row.status.label}`).join(". ");
    if (request.scope === "finding") {
      if (!item?.previewLabel) return;
      title = `${item.label} signature`;
      text = `${item.status.label} · ${item.detail}`;
    }
    if (request.scope === "evidence") {
      if (!item?.evidencePreviewLabel) return;
      title = `${item.label} certificate`;
      text = item.evidence?.find((fact) => fact.label === "Certificate")?.value ?? "Unavailable";
    }
    this.closePreview();
    this.name.set(`${request.scope}.txt`);
    this.view.set({ request, title, text });
  }

  rename(name: string) {
    clearTimeout(this.saveTimer);
    this.name.set(name);
    this.receipt.set("");
    this.saving.set(false);
  }

  save() {
    const preview = this.view();
    if (!preview || this.saving()) return;
    const name = this.name().trim();
    if (!name || name === "report.txt") {
      this.receipt.set(name ? "That name is taken. Rename the copy." : "Enter a name.");
      return;
    }
    this.saving.set(true);
    this.receipt.set("Simulating save…");
    this.saveTimer = setTimeout(() => {
      if (
        this.view() !== preview ||
        this.snapshot().report?.attemptId !== preview.request.attemptId
      )
        return;
      this.saving.set(false);
      this.receipt.set(`Simulation complete for ${name}. No file was written.`);
    }, 700);
  }

  closePreview() {
    this.view.set(null);
    this.rename("");
  }
}
