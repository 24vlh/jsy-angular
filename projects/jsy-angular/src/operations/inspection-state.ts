export interface JsyInspectionKey {
  readonly documentId: string;
  readonly revision: string;
  readonly attemptId: string;
}

export interface JsyInspectionStatus {
  readonly label: string;
  readonly tone?: "positive" | "negative" | "warning";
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

export interface JsyInspectionLabels {
  readonly list: string;
  readonly detail: string;
  readonly width: string;
  readonly reset: string;
  readonly hide: string;
  readonly show: string;
  readonly back: string;
  readonly previous: string;
  readonly next: string;
  readonly empty: string;
  readonly evidence: string;
  readonly help: string;
  readonly close: string;
}

function text(...values: string[]) {
  if (values.some((value) => !value.trim()))
    throw new Error("Provide inspection IDs and visible text.");
}

function status(item: JsyInspectionStatus) {
  text(item.label);
  if (item.tone !== undefined && !["positive", "negative", "warning"].includes(item.tone))
    throw new Error("Unknown inspection status tone.");
}

export function inspectSnapshot(snapshot: JsyInspectionSnapshot) {
  const { documentId, revision, title, report, action } = snapshot;
  text(documentId, revision, title);
  if (action) {
    text(action.label);
    if (action.kind === "running") {
      text(action.attemptId, action.message);
      if (action.attemptId === report?.attemptId)
        throw new Error("Start a distinct inspection attempt.");
      const value = action.progress;
      if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 1))
        throw new RangeError("Give inspection progress as a fraction from zero to one.");
    } else if (action.kind !== "check") throw new Error("Unknown inspection action.");
  }
  if (!report) {
    if (!action?.message?.trim()) throw new Error("Explain why no report is available.");
    return snapshot;
  }
  if (report.documentId !== documentId || report.revision !== revision)
    throw new Error("The report belongs to a different subject or revision.");
  text(report.attemptId);
  status(report.conclusion);
  if (report.previewLabel !== undefined) text(report.previewLabel);
  const seen = new Set<string>();
  for (const item of report.findings) {
    text(item.id, item.label, item.detail);
    status(item.status);
    if (seen.has(item.id)) throw new Error("Use a unique ID for each finding.");
    seen.add(item.id);
    for (const fact of item.evidence ?? []) text(fact.label, fact.value);
    for (const value of [item.help, item.previewLabel, item.evidencePreviewLabel])
      if (value !== undefined) text(value);
    if (item.evidencePreviewLabel && !item.evidence?.length)
      throw new Error("Supply evidence before offering its preview.");
  }
  return snapshot;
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
  snapshot: JsyInspectionSnapshot,
  id: string | null,
  scope: JsyInspectionPreview["scope"],
): JsyInspectionPreview | null {
  const { report, action } = snapshot;
  if (!report || action?.kind === "running") return null;
  if (scope === "report")
    return report.previewLabel ? { ...inspectionKey(report), scope, findingId: null } : null;
  const item = report.findings.find((row) => row.id === id);
  if (!item || !(scope === "finding" ? item.previewLabel : item.evidencePreviewLabel)) return null;
  return { ...inspectionKey(report), scope, findingId: item.id };
}
