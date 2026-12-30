import type {
  JsyOutcomeItem,
  JsyOutcomeRequest,
  JsyOutcomeSnapshot,
  JsyRetryRequest,
} from "@24vlh/jsy-angular/operations";
import { computed, DestroyRef, Injectable, inject, signal } from "@angular/core";

const stages = {
  accepted: { status: "Accepted", tone: "positive" },
  copied: {
    status: "Copied",
    tone: "positive",
    evidence: "The copy is the same as the original.",
    action: "acknowledge",
  },
  copying: { status: "Copying", tone: "running", progress: { label: "Copying", max: 1 } },
  failed: {
    status: "Failed",
    tone: "negative",
    detail: "The archive has no copy.",
    action: "retry",
  },
  checking: { status: "Checking", tone: "running" },
  unknown: {
    status: "Unknown",
    tone: "waiting",
    detail: "The connection was lost.",
    evidence: "The archive did not say whether it has the copy. The original is safe.",
    action: "inspect",
  },
} satisfies Record<string, Omit<JsyOutcomeItem, "id" | "label">>;

type Stage = keyof typeof stages;

/** The timers stand for the archive. */
@Injectable()
export class ArchiveResultsService {
  readonly names: Readonly<Record<string, string>> = {
    tide: "Tide log",
    wind: "Wind log",
    visibility: "Visibility log",
  };
  private readonly report = signal<{ revision: number; stages: Readonly<Record<string, Stage>> }>({
    revision: 1,
    stages: { tide: "accepted", wind: "unknown", visibility: "failed" },
  });
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  readonly results = computed<JsyOutcomeSnapshot>(() => ({
    target: "Harbour archive",
    attemptId: "1",
    revision: this.report().revision,
    items: Object.entries(this.report().stages).map(([id, stage]) => ({
      id,
      label: this.names[id],
      ...stages[stage],
    })),
  }));

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const timer of this.timers) clearTimeout(timer);
    });
  }

  /** An unknown copy may exist. Look for it before you send another one. */
  check({ itemId }: JsyOutcomeRequest) {
    this.move([itemId], "checking");
    this.later(() => this.move([itemId], "failed"));
  }

  retry({ ids }: JsyRetryRequest) {
    this.move(ids, "copying");
    ids.forEach((id, index) => {
      this.later(() => this.move([id], "copied"), 900 * (index + 1));
    });
  }

  accept({ itemId }: JsyOutcomeRequest) {
    this.move([itemId], "accepted");
  }

  private move(ids: readonly string[], stage: Stage) {
    this.report.update(({ revision, stages }) => ({
      revision: revision + 1,
      stages: { ...stages, ...Object.fromEntries(ids.map((id) => [id, stage])) },
    }));
  }

  private later(task: () => void, wait = 900) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      task();
    }, wait);
    this.timers.add(timer);
  }
}
