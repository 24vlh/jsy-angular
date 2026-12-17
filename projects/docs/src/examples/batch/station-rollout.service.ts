import type {
  JsyOutcomeItem,
  JsyOutcomeRequest,
  JsyOutcomeSnapshot,
  JsyRecordRequest,
  JsyRetryRequest,
  JsyReviewSnapshot,
  JsySelectionRequest,
  JsySelectionSnapshot,
} from "@24vlh/jsy-angular/operations";
import { computed, signal } from "@angular/core";

const target = "Coastal stations";
const stations = [
  { id: "bay", label: "North Bay", interval: 60, note: "Wind and gusts" },
  { id: "pier", label: "East Pier", interval: 30, note: "Tide height" },
  { id: "point", label: "West Point", interval: 60, note: "Wave height" },
  { id: "inlet", label: "South Inlet", interval: 30, note: "Water temperature" },
];

function selected(ids: readonly string[]) {
  return stations.filter((row) => ids.includes(row.id));
}

function emptySelection(revision: number) {
  return {
    revision,
    query: "",
    checkedIds: [] as readonly string[],
    activeId: null as string | null,
  };
}

// A receipt belongs to one station in one attempt. A timeout alone proves nothing.
type Receipt = {
  target: string;
  attemptId: string;
  itemId: string;
  stageId: string;
  interval: number;
};

type State = "pending" | "applied" | "failed" | "unknown" | "unmatched" | "verified";
type Result = { id: string; label: string; state: State };
type Attempt = { attemptId: string; parentAttemptId?: string; results: readonly Result[] };

// Keep the observed result even when a later attempt takes over a failed station.
function present(row: Result, ready: boolean, retry?: Attempt): JsyOutcomeItem {
  const item = { id: row.id, label: row.label, stageId: "schedule" };
  switch (row.state) {
    case "pending":
      return {
        ...item,
        status: "Sending",
        detail: "Waiting for a reply.",
        evidence: "Requested a 15 min interval.",
        progress: { label: "Applying schedule", max: 1 },
      };
    case "unknown":
    case "unmatched":
      return {
        ...item,
        status: "Unknown",
        tone: "warning",
        action: "inspect",
        detail:
          row.state === "unknown"
            ? "No reply. Check the original request."
            : "No matching receipt. Check again.",
        evidence: "Timed out before acknowledgement.",
      };
    case "failed":
      return {
        ...item,
        status: retry ? "Retried" : "Failed",
        tone: retry ? undefined : "negative",
        action: ready && !retry ? "retry" : undefined,
        detail: retry ? `See attempt ${retry.attemptId}.` : "Station busy. Schedule unchanged.",
        evidence: "Station declined the update before writing.",
      };
    case "applied":
    case "verified":
      return {
        ...item,
        status: "Applied",
        tone: "positive",
        detail: "Every 15 min.",
        evidence:
          row.state === "verified"
            ? "The receipt confirms the schedule despite the timeout."
            : "Station confirmed the new schedule.",
      };
  }
}

export class StationRun {
  private readonly draft = signal(emptySelection(1));
  readonly query = computed(() => this.draft().query);
  readonly inspected = computed(() => stations.find((row) => row.id === this.draft().activeId));
  readonly inspectionHidden = computed(
    () => !this.selection().items.some((row) => row.id === this.inspected()?.id),
  );
  readonly selection = computed<JsySelectionSnapshot>(() => {
    const { revision, query, checkedIds, activeId } = this.draft();
    const items = stations
      .filter((row) => row.label.toLowerCase().includes(query.trim().toLowerCase()))
      .map((row) => ({
        id: row.id,
        label: row.label,
        detail: `Every ${row.interval} min`,
        selectLabel: `Select ${row.label}`,
        inspectLabel: `Inspect ${row.label}`,
      }));
    return { revision, items, checkedIds, activeId };
  });

  private readonly log = signal<{ revision: number; attempts: readonly Attempt[] }>({
    revision: 0,
    attempts: [],
  });
  private readonly latest = computed(() => {
    const stations = new Map<string, State>();
    for (const attempt of this.log().attempts) {
      for (const row of attempt.results) stations.set(row.id, row.state);
    }
    return [...stations.values()];
  });
  readonly busy = computed(() => this.latest().includes("pending"));
  readonly unknown = computed(
    () => this.latest().filter((state) => state === "unknown" || state === "unmatched").length,
  );
  readonly summary = computed(() => {
    const states = this.latest();
    const applied = states.filter((state) => state === "applied" || state === "verified").length;
    const failed = states.filter((state) => state === "failed").length;
    const parts = [`${applied} of ${states.length} applied`, `${failed} failed`];
    if (this.busy()) parts.push("Sending updates");
    if (this.unknown()) parts.push(`${this.unknown()} unknown`);
    return parts.join(" · ");
  });

  // Wait for all replies and outstanding receipts before offering any retry.
  readonly history = computed<readonly JsyOutcomeSnapshot[]>(() => {
    const { revision, attempts } = this.log();
    const ready = !this.busy() && !this.unknown();
    return attempts.map(({ attemptId, parentAttemptId, results }) => ({
      target,
      attemptId,
      parentAttemptId,
      revision,
      items: results.map((row) => {
        const child = attempts.find(
          (next) =>
            next.parentAttemptId === attemptId && next.results.some((item) => item.id === row.id),
        );
        return present(row, ready, child);
      }),
    }));
  });
  private sequence = 0;
  private retryNumber = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private receipt?: Receipt;

  filter(query: string) {
    if (!this.history().length)
      this.draft.update((d) => ({ ...d, query, revision: d.revision + 1 }));
  }

  record(action: "inspect" | "toggle", { id, revision }: JsyRecordRequest) {
    const view = this.selection();
    if (
      this.history().length ||
      revision !== view.revision ||
      !view.items.some((row) => row.id === id)
    )
      return;
    if (action === "inspect") {
      this.draft.update((d) => ({ ...d, activeId: id, revision: revision + 1 }));
      return;
    }
    const ids = new Set(view.checkedIds);
    if (!ids.delete(id)) ids.add(id);
    this.choose(ids);
  }

  change(action: "select" | "clear", { revision, ids }: JsySelectionRequest) {
    const view = this.selection();
    if (this.history().length || revision !== view.revision) return;
    const visible = new Set(view.items.map((row) => row.id));
    const checked = new Set(view.checkedIds);
    for (const id of ids) {
      if (action === "select" && visible.has(id)) checked.add(id);
      if (action === "clear" && !visible.has(id)) checked.delete(id);
    }
    this.choose(checked);
  }

  private choose(ids: Set<string>) {
    this.draft.update((d) => ({ ...d, checkedIds: [...ids], revision: d.revision + 1 }));
  }

  readonly review = computed(() => this.plan(this.selection().checkedIds));

  retryPlan(request: JsyRetryRequest) {
    return this.plan(request.ids, request);
  }

  private plan(ids: readonly string[], retry?: JsyRetryRequest): JsyReviewSnapshot {
    const rows = selected(ids);
    const hidden = (id: string) => !retry && !this.selection().items.some((row) => row.id === id);
    return {
      reviewId: retry ? ++this.retryNumber : this.selection().revision,
      target,
      actor: "Duty operator",
      revision: retry
        ? `Retry of attempt ${retry.attemptId}`
        : `Selection ${this.selection().revision}`,
      scope: `${rows.length} ${rows.length === 1 ? "station" : "stations"}`,
      changes: rows.map((row) => ({
        label: hidden(row.id) ? `${row.label} · Hidden by filter` : row.label,
        current: `Every ${row.interval} min`,
        proposed: "Every 15 min",
      })),
      consequences: [
        "Each station will send four reports per hour. This simulation sends no data.",
      ],
      allowed: rows.length > 0 && (retry ? this.canRetry(retry) : !this.history().length),
      blockers: [],
    };
  }

  apply(reviewId: number) {
    const plan = this.review();
    if (this.history().length || !plan.allowed || reviewId !== plan.reviewId) return;
    this.start(this.selection().checkedIds);
  }

  private update(attempts: readonly Attempt[]) {
    this.log.update(({ revision }) => ({ revision: revision + 1, attempts }));
  }

  private start(ids: readonly string[], parentAttemptId?: string) {
    const attemptId = String(++this.sequence);
    const results = selected(ids).map(({ id, label }): Result => ({ id, label, state: "pending" }));
    this.update([...this.log().attempts, { attemptId, parentAttemptId, results }]);
    this.timer = setTimeout(() => {
      this.replace(attemptId, (row) => {
        if (parentAttemptId || row.id === "bay") return "applied";
        if (row.id !== "point") return "failed";
        // West Point applies the change, but its response never reaches the client.
        this.receipt = { target, attemptId, itemId: row.id, stageId: "schedule", interval: 15 };
        return "unknown";
      });
    }, 750);
  }

  private replace(id: string, resolve: (row: Result) => State) {
    this.update(
      this.log().attempts.map((attempt) =>
        attempt.attemptId !== id
          ? attempt
          : {
              ...attempt,
              results: attempt.results.map((row) => ({ ...row, state: resolve(row) })),
            },
      ),
    );
  }

  private original(request: JsyOutcomeRequest | JsyRetryRequest) {
    const first = this.history()[0];
    if (
      first &&
      first.target === request.target &&
      first.attemptId === request.attemptId &&
      first.revision === request.revision
    )
      return first;
    return undefined;
  }

  reconcile(request: JsyOutcomeRequest, receipt = this.receipt) {
    const attempt = this.original(request);
    const item = attempt?.items.find(
      (row) => row.id === request.itemId && row.stageId === request.stageId,
    );
    if (!attempt || item?.action !== "inspect") return;
    const matches =
      receipt &&
      receipt.target === request.target &&
      receipt.attemptId === request.attemptId &&
      receipt.itemId === request.itemId &&
      receipt.stageId === request.stageId &&
      receipt.interval === 15;
    this.replace(attempt.attemptId, (row) =>
      row.id !== item.id ? row.state : matches ? "verified" : "unmatched",
    );
  }

  private canRetry(request: JsyRetryRequest) {
    const attempt = this.original(request);
    return (
      !!attempt &&
      request.ids.length > 0 &&
      new Set(request.ids).size === request.ids.length &&
      request.ids.every((id) =>
        attempt.items.some((item) => item.id === id && item.action === "retry"),
      )
    );
  }

  retry(request: JsyRetryRequest) {
    if (this.canRetry(request)) this.start(request.ids, request.attemptId);
  }
  dispose() {
    clearTimeout(this.timer);
  }

  reset() {
    this.dispose();
    this.receipt = undefined;
    this.update([]);
    this.draft.set(emptySelection(this.draft().revision + 1));
  }
}
