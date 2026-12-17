// The page simulates one report service. Each example has its own saved value and attempt.
export const labels = {
  open: "Review change",
  title: "Review report delivery",
  cancel: "Cancel",
  confirm: "Apply schedule",
  inspect: "Inspect attempt",
  current: "Last verified",
  proposed: "Proposed",
  stale: "The review is out of date. Cancel and review the current schedule.",
  denied: "You no longer have permission to change this schedule.",
  expired: "The review expired. Cancel and request a new review.",
  type: (phrase: string) => `Type ${phrase} to confirm`,
};

export class Schedule {
  scenario = "normal";
  context = "original";
  verified = "Weekly";
  revision = 7;
  reviewId = 1;
  message = "";
  changed: () => void = () => {};
  sequence = 0;
  attempt: { attemptId: string; kind: "pending" | "unknown" | "checking"; message: string } | null =
    null;
  receipt: { attemptId: string; target: string; proposed: string } | null = null;
  timer?: ReturnType<typeof setTimeout>;

  view() {
    const target = this.context === "workspace" ? "Lagoon" : "Harbour";
    const proposed = this.verified === "Weekly" ? "Daily" : "Weekly";
    const snapshot = {
      reviewId: this.reviewId,
      target,
      actor: this.context === "account" ? "Archive editor" : "Report editor",
      revision: `Revision ${this.context === "revision" ? this.revision + 1 : this.revision}`,
      scope: "Tide, wind and visibility reports",
      allowed: this.context !== "access",
      phrase: target,
      changes: [{ label: "Delivery schedule", current: this.verified, proposed }],
      consequences: [
        `12 subscribers will receive the digest ${proposed === "Daily" ? "every morning" : "on Mondays"}.`,
        "Delivery starts with the next archive update. Past reports stay available.",
      ],
      blockers:
        this.scenario === "offline"
          ? ["The archive is offline. Restore the connection before scheduling delivery."]
          : [],
    };
    return {
      snapshot,
      context: this.context,
      scenario: this.scenario,
      attempt: this.attempt,
      message: this.message,
    };
  }

  simulate(scenario: string) {
    if (this.attempt) return;
    this.scenario = scenario;
    this.message = "";
    this.reviewId++;
    this.changed();
  }

  change(context: string) {
    if (this.attempt || context === this.context) return;
    this.context = context;
    this.reviewId++;
    this.changed();
  }

  cancel() {
    this.change("original");
  }

  confirm(reviewId: number) {
    const { snapshot } = this.view();
    if (
      this.attempt ||
      reviewId !== snapshot.reviewId ||
      this.context !== "original" ||
      !snapshot.allowed ||
      snapshot.blockers.length
    )
      return;
    const attemptId = `R-${++this.sequence}`;
    const scenario = this.scenario;
    const target = snapshot.target;
    this.reviewId++;
    this.message = "";
    this.attempt = {
      attemptId,
      kind: "pending",
      message: `${target} · ${attemptId} · Applying schedule…`,
    };
    this.timer = setTimeout(() => {
      if (this.attempt?.attemptId !== attemptId || this.attempt.kind !== "pending") return;
      if (scenario === "rejected") {
        this.message = `${target} · ${attemptId} · Change rejected. Delivery is still ${this.verified.toLowerCase()}.`;
        this.attempt = null;
      } else {
        this.receipt = { attemptId, target, proposed: snapshot.changes[0].proposed };
        if (scenario === "lost") {
          this.attempt = {
            attemptId,
            kind: "unknown",
            message: `${target} · ${attemptId} · No reply. Check this attempt before making another change.`,
          };
        } else {
          this.verify(attemptId);
        }
      }
      this.changed();
    }, 650);
    this.changed();
  }

  inspect(attemptId: string) {
    if (this.attempt?.kind !== "unknown" || this.attempt.attemptId !== attemptId) return;
    const previous = this.attempt;
    this.attempt = { attemptId, kind: "checking", message: `Checking ${attemptId}…` };
    this.timer = setTimeout(() => {
      if (this.attempt?.attemptId !== attemptId || this.attempt.kind !== "checking") return;
      if (!this.verify(attemptId)) this.attempt = previous;
      this.changed();
    }, 450);
    this.changed();
  }

  verify(attemptId: string) {
    const receipt = this.receipt;
    if (
      !receipt ||
      receipt.attemptId !== attemptId ||
      receipt.target !== this.view().snapshot.target ||
      this.attempt?.attemptId !== attemptId
    )
      return false;
    this.verified = receipt.proposed;
    this.revision++;
    this.reviewId++;
    this.message = `${receipt.target} · ${attemptId} · ${this.verified} delivery verified.`;
    this.attempt = this.receipt = null;
    return true;
  }

  dispose() {
    clearTimeout(this.timer);
  }
}
