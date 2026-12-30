import type { JsyStatusTone } from "./status";

export interface JsyInspectionKey {
  readonly documentId: string;
  readonly revision: string;
  readonly attemptId: string;
}

export interface JsyInspectionStatus {
  readonly label: string;
  readonly tone?: JsyStatusTone;
}

export interface JsyInspectionFinding {
  readonly id: string;
  readonly label: string;
  readonly status: JsyInspectionStatus;
  readonly detail: string;
  readonly evidence?: readonly { readonly label: string; readonly value: string }[];
  readonly help?: string;
  readonly previewLabel?: string;
  readonly evidencePreviewLabel?: string;
}

export interface JsyInspectionReport extends JsyInspectionKey {
  readonly conclusion: JsyInspectionStatus;
  readonly findings: readonly JsyInspectionFinding[];
  readonly previewLabel?: string;
}

/** A running attempt can coexist with the last completed report for this subject. */
export interface JsyInspectionSnapshot {
  readonly documentId: string;
  readonly revision: string;
  readonly title: string;
  readonly report: JsyInspectionReport | null;
  /** Why there is no report. The message of the action can say it too. */
  readonly reason?: string;
  readonly action?:
    | { readonly kind: "check"; readonly label: string; readonly message?: string }
    | {
        readonly kind: "running";
        readonly attemptId: string;
        readonly label: string;
        readonly message: string;
        readonly progress?: number;
      };
}

export interface JsyInspectionSelection extends JsyInspectionKey {
  readonly findingId: string;
}

export type JsyInspectionPreview =
  | (JsyInspectionKey & { readonly scope: "report"; readonly findingId: null })
  | (JsyInspectionSelection & { readonly scope: "finding" | "evidence" });

/**
 * Reports come from a server, so a wrong one must not stop the page. A report about another
 * document or revision counts as none. A second finding with the same ID is left out.
 */
export function readInspection(snapshot: JsyInspectionSnapshot): {
  readonly report: JsyInspectionReport | null;
  /** The report that came is about another document or revision. */
  readonly foreign: boolean;
  readonly problem: string | null;
} {
  const { documentId, revision, report } = snapshot;
  if (!report) return { report, foreign: false, problem: null };
  if (report.documentId !== documentId || report.revision !== revision)
    return {
      report: null,
      foreign: true,
      problem: "The report belongs to another document or revision.",
    };
  const ids = new Set(report.findings.map(({ id }) => id));
  if (ids.size === report.findings.length) return { report, foreign: false, problem: null };
  const findings = report.findings.filter(({ id }) => ids.delete(id));
  const problem = "Two findings have the same ID.";
  return { report: { ...report, findings }, foreign: false, problem };
}

/** A share from 0 to 1, or null while nobody knows it. */
export function inspectionProgress(progress: number | undefined) {
  if (progress === undefined || !Number.isFinite(progress)) return null;
  return Math.min(1, Math.max(0, progress));
}

export function retainFinding(
  report: JsyInspectionReport | null,
  previous?: {
    source: JsyInspectionReport | null;
    value: string | null;
  },
) {
  if (!report) return null;
  if (
    previous?.source?.documentId === report.documentId &&
    previous.source.revision === report.revision &&
    report.findings.some((item) => item.id === previous.value)
  )
    return previous.value;
  return report.findings[0]?.id ?? null;
}

export function inspectionKey({
  documentId,
  revision,
  attemptId,
}: JsyInspectionKey): JsyInspectionKey {
  return { documentId, revision, attemptId };
}

export function inspectionPreview(
  report: JsyInspectionReport | null,
  id: string | null,
  scope: JsyInspectionPreview["scope"],
): JsyInspectionPreview | null {
  if (!report) return null;
  if (scope === "report")
    return report.previewLabel ? { ...inspectionKey(report), scope, findingId: null } : null;
  const item = report.findings.find((row) => row.id === id);
  if (!item || !(scope === "finding" ? item.previewLabel : item.evidencePreviewLabel)) return null;
  return { ...inspectionKey(report), scope, findingId: item.id };
}
