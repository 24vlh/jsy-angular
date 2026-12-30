/** What someone is about to approve. */
export interface JsyReviewSnapshot {
  /** Raise it whenever the facts change, also when they change back. It names the approval. */
  readonly reviewId: number;
  /** What changes, for example a device or a file. */
  readonly target: string;
  /** The part of it that changes. */
  readonly scope?: string;
  /** Who makes the change. */
  readonly actor?: string;
  /** The state of the facts, for example a version or a time. */
  readonly revision?: string;
  readonly changes: readonly {
    readonly label: string;
    readonly current: string;
    readonly proposed: string;
  }[];
  readonly consequences?: readonly string[];
  /** Reasons why the change cannot happen now. One is enough to stop it. */
  readonly blockers?: readonly string[];
  /** False when this person may not make the change. */
  readonly allowed?: boolean;
  /** Words to type first, exactly like this. Nothing secret. */
  readonly phrase?: string;
  /** Milliseconds since 1970. After this moment the review has to be opened again. */
  readonly expiresAt?: number;
}

/** The approved change while its result is not known yet. */
export interface JsyReviewAttempt {
  readonly attemptId: string;
  /** "unknown" offers to check the result, for example after a lost connection. */
  readonly kind: "pending" | "unknown" | "checking";
  readonly message: string;
}

const sameLines = (a: readonly string[] = [], b: readonly string[] = []) =>
  a.length === b.length && a.every((line, index) => line === b[index]);

export const allowed = (review: JsyReviewSnapshot) => review.allowed !== false;

// A new object with the same facts is the same review. Other facts under an old ID are not.
export function sameReview(a: JsyReviewSnapshot, b: JsyReviewSnapshot) {
  return (
    a.reviewId === b.reviewId &&
    a.target === b.target &&
    a.actor === b.actor &&
    a.revision === b.revision &&
    a.scope === b.scope &&
    allowed(a) === allowed(b) &&
    a.phrase === b.phrase &&
    a.expiresAt === b.expiresAt &&
    a.changes.length === b.changes.length &&
    a.changes.every(
      (row, i) =>
        row.label === b.changes[i].label &&
        row.current === b.changes[i].current &&
        row.proposed === b.changes[i].proposed,
    ) &&
    sameLines(a.consequences, b.consequences) &&
    sameLines(a.blockers, b.blockers)
  );
}

export function expired(review: JsyReviewSnapshot, now: number) {
  const end = review.expiresAt;
  return end !== undefined && (!Number.isFinite(end) || end <= now);
}

/**
 * The highest review ID that was approved. When the attempt is over, the same facts may be
 * reviewed again, for example after the server refused.
 */
export function reservedReview(
  attempt: string | null,
  previous?: { readonly source: string | null; readonly value: number },
) {
  if (!previous) return -1;
  return previous.source !== null && attempt === null ? -1 : previous.value;
}
