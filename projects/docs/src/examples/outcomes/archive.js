// The sample application owns all simulated storage and retry decisions.
const names = { tide: "Tide log", wind: "Wind log", visibility: "Visibility log" };
export const labels = {
  list: ({ target, attemptId }) => `${target} · Attempt ${attemptId}`,
  inspect: "Inspect",
  acknowledge: "Accept",
  select: "Retry",
  retry: "Retry selected",
};
export const review = {
  idPrefix: "archive-retry",
  labels: {
    open: "Review retry",
    title: "Review retry",
    cancel: "Cancel",
    confirm: "Retry selected",
    inspect: "Inspect attempt",
    current: "Last result",
    proposed: "Next action",
    stale: "Results changed. Check the original attempt and select the reports again.",
    denied: "You can no longer copy reports.",
    expired: "The review expired. Select the reports again.",
    type: (phrase) => `Type ${phrase} to confirm`,
  },
  plan: ({ target, attemptId, revision, ids }) => ({
    reviewId: revision,
    target,
    actor: "Archive editor",
    revision: `Attempt ${attemptId}`,
    scope: ids.map((id) => names[id]).join(", "),
    allowed: true,
    blockers: [],
    changes: ids.map((id) => ({
      label: names[id],
      current: "Failed",
      proposed: "Copy and verify",
    })),
    consequences: [
      "Only the selected reports will be retried. The original results will stay available.",
    ],
  }),
};

const states = /** @type {const} */ ({
  accepted: {
    status: "Accepted",
    tone: "positive",
    detail: "Copy checked and accepted.",
    count: 2,
  },
  unknown: {
    status: "Unknown",
    tone: "warning",
    detail: "No reply. Inspect before retrying.",
    action: "inspect",
    count: null,
  },
  inspecting: { status: "Checking", detail: "Reading the original result.", count: null },
  failed: {
    status: "Failed",
    tone: "negative",
    detail: "No copy found. Safe to retry.",
    action: "retry",
    count: 0,
  },
  copying: { status: "Copying", detail: "Waiting for the archive.", count: 0 },
  copied: { status: "Copied", detail: "Verification in progress.", count: 1 },
  verified: {
    status: "Verified",
    tone: "positive",
    detail: "Ready for acceptance.",
    action: "acknowledge",
    count: 2,
  },
});

function present(row) {
  const { status, tone, detail, action, count } = states[row.stageId];
  return {
    id: row.id,
    label: names[row.id],
    stageId: row.stageId,
    status,
    tone,
    detail: row.child
      ? `Retried in attempt ${row.child}.`
      : row.mismatch
        ? "Unrelated reply ignored. Inspect again."
        : detail,
    action: row.child ? undefined : action,
    evidence: row.evidence,
    progress: {
      label: count === null ? "Progress unknown" : `${count} of 2 stages`,
      max: 2,
      value: count ?? undefined,
    },
  };
}

export class Archive {
  attempts = [
    {
      attemptId: "1",
      target: "Harbour archive",
      items: [
        {
          id: "tide",
          stageId: "accepted",
          evidence: "The archive matched the source and the editor accepted the report.",
        },
        {
          id: "wind",
          stageId: "unknown",
          evidence: "The connection closed before the archive replied. The source is intact.",
        },
        {
          id: "visibility",
          stageId: "failed",
          evidence: "The archive refused the copy before it started. The source is intact.",
        },
      ],
    },
  ];
  active = this.attempts[0];
  revision = 1;
  unrelated = false;
  changed = () => {};
  timers = new Set();

  view() {
    const { attemptId, target, parentAttemptId } = this.active;
    const items = this.active.items.map(present);
    const counts = new Map();
    for (const item of items) counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
    const summary = Array.from(counts, ([label, n]) => `${n} ${label.toLowerCase()}`).join(" · ");
    return {
      snapshot: { target, attemptId, parentAttemptId, revision: this.revision, items },
      summary,
      unrelated: this.unrelated,
      canInspect: items.some((item) => item.action === "inspect"),
      history: this.attempts.map(({ attemptId, parentAttemptId }) => ({
        id: attemptId,
        label:
          `Attempt ${attemptId}` +
          (parentAttemptId ? ` · Retry of attempt ${parentAttemptId}` : " · Original"),
      })),
    };
  }

  update() {
    this.revision++;
    this.changed();
  }
  show(id) {
    const attempt = this.attempts.find((a) => a.attemptId === id);
    if (!attempt || attempt === this.active) return;
    this.active = attempt;
    this.unrelated = false;
    this.update();
  }
  matches(request) {
    return (
      request.attemptId === this.active.attemptId &&
      request.target === this.active.target &&
      request.revision === this.revision
    );
  }

  inspect(request) {
    if (!this.matches(request) || request.stageId !== "unknown") return;
    const row = this.active.items.find((r) => r.id === request.itemId && r.stageId === "unknown");
    if (!row) return;
    const unrelated = this.unrelated;
    this.unrelated = false;
    row.stageId = "inspecting";
    row.mismatch = false;
    const key = this.key(this.active, row);
    this.later(() => {
      const receipt = unrelated ? { ...key, itemId: "visibility" } : key;
      if (!this.receive(key, receipt) && row.stageId === "inspecting") {
        row.stageId = "unknown";
        row.mismatch = true;
        row.evidence =
          "The archive replied about the Visibility log. The Wind log still has no result.";
        if (this.active.attemptId === key.attemptId) this.update();
      }
    });
    this.update();
  }

  retry(request) {
    if (
      !this.matches(request) ||
      !request.ids.length ||
      new Set(request.ids).size !== request.ids.length
    )
      return;
    const parent = this.active;
    const rows = request.ids.map((id) => parent.items.find((item) => item.id === id));
    if (!rows.every((row) => row && !row.child && row.stageId === "failed")) return;
    const attempt = {
      attemptId: String(this.attempts.length + 1),
      target: parent.target,
      parentAttemptId: parent.attemptId,
      items: rows.map((row) => ({
        id: row.id,
        stageId: "copying",
        evidence: `Retry of attempt ${parent.attemptId}. The source is unchanged.`,
      })),
    };
    for (const row of rows) row.child = attempt.attemptId;
    this.attempts.push(attempt);
    this.active = attempt;
    this.unrelated = false;
    for (const row of attempt.items) {
      const key = this.key(attempt, row);
      this.later(() => this.receive(key, { ...key }));
    }
    this.update();
  }

  // Read results in the scope that issued the operation, even when another attempt is visible.
  key(attempt, row) {
    return {
      target: attempt.target,
      attemptId: attempt.attemptId,
      itemId: row.id,
      stageId: row.stageId,
    };
  }
  receive(expected, { target, attemptId, itemId, stageId }) {
    if (
      expected.target !== target ||
      expected.attemptId !== attemptId ||
      expected.itemId !== itemId ||
      expected.stageId !== stageId
    )
      return false;
    const attempt = this.attempts.find((a) => a.attemptId === attemptId && a.target === target);
    const row = attempt?.items.find((r) => r.id === itemId && r.stageId === stageId);
    if (!row) return false;
    if (stageId === "inspecting") {
      row.stageId = "failed";
      row.evidence = "The original attempt recorded no copy at the destination.";
    } else if (stageId === "copying") {
      row.stageId = "copied";
      row.evidence = "The archive confirmed the copy. A separate content check is running.";
      const key = this.key(attempt, row);
      this.later(() => this.receive(key, { ...key }));
    } else if (stageId === "copied") {
      row.stageId = "verified";
      row.evidence = "The archived content matches the source. Accept this result after review.";
    } else return false;
    if (attempt === this.active) this.update();
    return true;
  }
  acknowledge(request) {
    if (!this.matches(request) || request.stageId !== "verified") return;
    const row = this.active.items.find((r) => r.id === request.itemId && r.stageId === "verified");
    if (!row) return;
    row.stageId = "accepted";
    row.evidence = "The archived content matched the source and you accepted this result.";
    this.update();
  }
  later(task) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      task();
    }, 900);
    this.timers.add(timer);
  }
  dispose() {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }
}
