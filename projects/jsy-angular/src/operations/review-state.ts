/** Issue a larger reviewId whenever the reviewed facts change, including a return to a previous target. */
export interface JsyReviewSnapshot {
  readonly reviewId: number;
  readonly target: string;
  readonly actor: string;
  readonly revision: string;
  readonly scope: string;
  readonly changes: readonly {
    readonly label: string;
    readonly current: string;
    readonly proposed: string;
  }[];
  readonly consequences: readonly string[];
  readonly blockers: readonly string[];
  readonly allowed: boolean;
  /** Optional non-secret acknowledgement, matched exactly. */
  readonly phrase?: string;
  /** Absolute deadline in milliseconds since the Unix epoch. */
  readonly expiresAt?: number;
}

export interface JsyReviewAttempt {
  readonly attemptId: string;
  readonly kind: "pending" | "unknown" | "checking";
  readonly message: string;
}

export interface JsyReviewLabels {
  readonly open: string;
  readonly title: string;
  readonly cancel: string;
  readonly confirm: string;
  readonly inspect: string;
  readonly current: string;
  readonly proposed: string;
  readonly stale: string;
  readonly denied: string;
  readonly expired: string;
  readonly type: (phrase: string) => string;
}

// Accept equivalent immutable bindings, but fail closed on changed evidence even if an ID was reused.
export function sameReview(a: JsyReviewSnapshot, b: JsyReviewSnapshot) {
  return (
    a.reviewId === b.reviewId &&
    a.target === b.target &&
    a.actor === b.actor &&
    a.revision === b.revision &&
    a.scope === b.scope &&
    a.allowed === b.allowed &&
    a.phrase === b.phrase &&
    a.expiresAt === b.expiresAt &&
    a.changes.length === b.changes.length &&
    a.changes.every(
      (row, i) =>
        row.label === b.changes[i].label &&
        row.current === b.changes[i].current &&
        row.proposed === b.changes[i].proposed,
    ) &&
    a.consequences.length === b.consequences.length &&
    a.consequences.every((line, i) => line === b.consequences[i]) &&
    a.blockers.length === b.blockers.length &&
    a.blockers.every((line, i) => line === b.blockers[i])
  );
}

export function expired(review: JsyReviewSnapshot, now: number) {
  const end = review.expiresAt;
  return end !== undefined && (!Number.isFinite(end) || end <= now);
}
