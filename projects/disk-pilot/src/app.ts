import { JsyButton, JsyDialog, JsyIcon } from "@24vlh/jsy-angular";
import {
  type JsyOutcomeRequest,
  JsyOutcomes,
  type JsyRecordRequest,
  type JsyRetryRequest,
  type JsyRetryReview,
  JsyReview,
  JsyScopedSelection,
  type JsySelectionCounts,
  type JsySelectionRequest,
  type JsySelectionSnapshot,
} from "@24vlh/jsy-angular/operations";
import core from "@24vlh/jsy-css/icons/core.json";
import { DatePipe } from "@angular/common";
import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { description, outcome, outcomeLabels, review, reviewLabels } from "./presentation";
import {
  canRetry,
  conflict,
  type Disk,
  disk,
  disks,
  type Inventory,
  observed,
  prior,
} from "./recovery";
import { PilotSession } from "./session";

const target = "Read-only connection";
const defaults = (): string[] => disks.slice(0, 3).map((d) => d.device);

@Component({
  selector: "pilot-app",
  imports: [JsyIcon, JsyButton, JsyDialog, JsyScopedSelection, JsyReview, JsyOutcomes, DatePipe],
  providers: [PilotSession],
  templateUrl: "./app.html",
})
export class PilotApp {
  readonly icons = core;
  readonly session = inject(PilotSession);
  readonly state = this.session.state;
  readonly history = signal(false);
  readonly settings = signal(false);
  readonly resetRevision = signal<number | null>(null);
  readonly filter = signal("");
  readonly inspected = signal<Disk>(disks[0]);
  private readonly checked = signal(defaults());
  private readonly edits = signal(0);
  private readonly destination = viewChild<ElementRef<HTMLElement>>("destination");
  private readonly navigate = signal(false);
  readonly reviewLabels = reviewLabels;
  readonly outcomeLabels = outcomeLabels;
  readonly description = description;
  readonly devices = computed(() => observed(this.state(), this.inspected().volume));
  readonly showReturn = signal(false);
  private readonly details = viewChild<ElementRef<HTMLElement>>("details");
  readonly count = ({ checked, hidden }: JsySelectionCounts) =>
    `${checked} selected · ${hidden} hidden`;
  readonly issue = computed(() => conflict(this.state(), disks[2]));
  readonly available = computed(() =>
    disks.filter((d) => !prior(this.state(), d.device) && !conflict(this.state(), d)),
  );
  readonly selected = computed(() =>
    disks.filter((d) => this.checked().includes(d.device) && !prior(this.state(), d.device)),
  );
  readonly selection = computed<JsySelectionSnapshot>(() => {
    const query = this.filter().trim().toLowerCase();
    return {
      revision: this.edits() + this.state().revision,
      checkedIds: this.selected().map((d) => d.device),
      activeId: this.inspected().device,
      items: disks
        .filter((d) =>
          [d.device, d.volume, d.name, d.format].some((v) => v.toLowerCase().includes(query)),
        )
        .map((d) => ({
          id: d.device,
          label: d.name,
          detail: `${d.device} · ${d.capacity} GB · ${description(this.state(), d)}`,
          selectLabel: `Select ${d.name}`,
          inspectLabel: `Inspect ${d.name}`,
          disabled: !this.available().includes(d) && !this.selected().includes(d),
        })),
    };
  });
  readonly plan = computed(() => {
    const { items, checkedIds, revision } = this.selection();
    return review(
      this.state(),
      this.selected(),
      checkedIds.filter((id) => !items.some((item) => item.id === id)),
      revision,
    );
  });
  readonly recorded = computed(() =>
    this.state().attempts.reduce((n, attempt) => n + attempt.rows.length, 0),
  );
  readonly results = computed(() => {
    const state = this.state();
    return [...state.attempts].reverse().map((attempt) => ({
      time: attempt.time,
      release: !!state.run && !state.released && attempt.rows.some((row) => row.result === "busy"),
      snapshot: {
        target,
        attemptId: attempt.id,
        parentAttemptId: attempt.parent,
        revision: state.revision,
        items: attempt.rows.map((row) => outcome(state, attempt, row, !!this.session.problem())),
      },
    }));
  });
  readonly retryConfig: JsyRetryReview = {
    idPrefix: "retry-disk",
    labels: {
      ...reviewLabels,
      open: "Review retry",
      title: "Review retry",
      confirm: "Retry connection",
    },
    plan: (request) =>
      review(this.state(), request.ids.map(disk), [], request.revision, request.attemptId),
  };

  constructor() {
    void this.session.load().then((saved) => {
      if (saved) {
        this.checked.set([]);
        this.history.set(true);
      }
    });
    afterRenderEffect(() => {
      if (!this.navigate()) return;
      const heading = this.destination()?.nativeElement;
      if (heading) {
        this.navigate.set(false);
        heading.focus();
        heading.scrollIntoView({ block: "nearest" });
      }
    });
  }

  showHistory(open: boolean) {
    this.showReturn.set(false);
    this.history.set(open);
    this.navigate.set(true);
    this.session.notice.set("");
  }

  search(value: string) {
    this.filter.set(value);
    this.edits.update((n) => n + 1);
  }

  inspect(request: JsyRecordRequest) {
    if (request.revision !== this.selection().revision) return;
    this.inspected.set(disk(request.id));
    const details = this.details()?.nativeElement;
    if (!details) return;
    const rect = details.getBoundingClientRect();
    const outside =
      rect.top >= window.innerHeight || rect.bottom > window.innerHeight || rect.top < 0;
    this.showReturn.set(outside);
    if (outside) {
      details.focus({ preventScroll: true });
      details.scrollIntoView({ block: "start" });
    }
  }

  select(action: "add" | "remove" | "toggle", request: JsySelectionRequest | JsyRecordRequest) {
    if (request.revision !== this.selection().revision) return;
    const ids = new Set(this.selection().checkedIds);
    for (const id of "ids" in request ? request.ids : [request.id]) {
      if (action === "remove" || (action === "toggle" && ids.has(id))) ids.delete(id);
      else ids.add(id);
    }
    this.checked.set([...ids]);
    this.edits.update((n) => n + 1);
  }

  connect(id: number) {
    const plan = this.plan();
    if (id === plan.reviewId && plan.allowed && !plan.blockers.length)
      void this.submit(this.selected());
  }

  retry(request: JsyRetryRequest) {
    const state = this.state();
    const source = state.attempts.find((a) => a.id === request.attemptId);
    if (
      request.target !== target ||
      request.revision !== state.revision ||
      !source ||
      !request.ids.length ||
      new Set(request.ids).size !== request.ids.length ||
      !request.ids.every((id) =>
        source.rows.some((row) => row.request.device === id && canRetry(state, source, row)),
      )
    )
      return;
    void this.submit(request.ids.map(disk), source.id);
  }

  private async submit(disks: Disk[], parent?: string) {
    const targets = disks.map(({ device, volume }) => ({ device, volume }));
    if (await this.session.save({ kind: "submit", time: Date.now(), targets, parent })) {
      this.checked.set([]);
      this.search("");
      this.showHistory(true);
    }
  }

  check(request: JsyOutcomeRequest) {
    const state = this.state();
    const attempt = state.attempts.find((a) => a.id === request.attemptId);
    const row = attempt?.rows.find(
      (r) => r.request.id === request.stageId && r.request.device === request.itemId,
    );
    if (
      request.target !== target ||
      request.revision !== state.revision ||
      !attempt ||
      row?.result !== "unknown" ||
      conflict(state, row.request)
    )
      return;
    void this.session.save({ kind: "check", attempt: attempt.id, request: row.request.id });
  }

  inventory(value: Inventory) {
    void this.session.save({ kind: "inventory", value });
  }

  closeSettings() {
    this.settings.set(false);
    this.resetRevision.set(null);
  }

  async reset() {
    const revision = this.resetRevision();
    if (revision === null || revision !== this.state().revision) return;
    if (await this.session.save({ kind: "reset" }, revision)) {
      this.closeSettings();
      this.checked.set(defaults());
      this.inspected.set(disks[0]);
      this.search("");
      this.showHistory(false);
    }
  }
}
