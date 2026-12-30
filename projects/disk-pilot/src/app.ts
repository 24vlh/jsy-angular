import {
  JsyButton,
  JsyConfirm,
  type JsyDataState,
  JsyDialog,
  JsyDialogTitle,
  JsyIcon,
  JsyNotify,
  JsySelection,
  JsyState,
  JsyTime,
} from "@24vlh/jsy-angular";
import {
  JsyPanelLayout,
  JsyScopedSelection,
  type JsySelectionItem,
  JsySidePanel,
} from "@24vlh/jsy-angular/data";
import {
  type JsyOutcomeRequest,
  JsyOutcomes,
  type JsyRetryRequest,
  type JsyRetryReview,
  JsyReview,
  type JsyReviewSnapshot,
} from "@24vlh/jsy-angular/operations";
import { adjustmentsIcon, diskIcon, recoveryIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterNextRender,
  Component,
  computed,
  type ElementRef,
  Injector,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from "@angular/core";
import {
  description,
  outcome,
  outcomeLabels,
  retryLabels,
  review,
  reviewLabels,
} from "./presentation";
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
const defaults = () => JsySelection.of(disks.slice(0, 3).map((d) => d.device));

@Component({
  selector: "pilot-app",
  imports: [
    JsyButton,
    JsyDialog,
    JsyDialogTitle,
    JsyIcon,
    JsyOutcomes,
    JsyPanelLayout,
    JsyReview,
    JsyScopedSelection,
    JsySidePanel,
    JsyState,
    JsyTime,
  ],
  providers: [PilotSession],
  host: { "(window:hashchange)": "arrive()" },
  templateUrl: "./app.html",
})
export class PilotApp {
  readonly icons = { adjustments: adjustmentsIcon, disk: diskIcon, recovery: recoveryIcon };
  readonly session = inject(PilotSession);
  readonly state = this.session.state;
  readonly page = computed<JsyDataState>(() => {
    if (this.session.failed()) return "failed";
    return this.session.ready() ? "ready" : "loading";
  });
  /** Both pages have an address, so Back and a reload lead to them. */
  readonly history = signal(location.hash === "#history");
  readonly settings = signal(false);
  readonly filter = signal("");
  readonly inspected = signal<string | null>(null);
  readonly reviewLabels = reviewLabels;
  readonly outcomeLabels = outcomeLabels;
  private readonly confirm = inject(JsyConfirm);
  private readonly notify = inject(JsyNotify);
  private readonly injector = inject(Injector);
  private readonly destination = viewChild<ElementRef<HTMLElement>>("destination");
  readonly checked = signal(defaults());

  readonly active = computed(() => {
    const active = disks.find((d) => d.device === this.inspected());
    if (!active) return null;
    const state = this.state();
    return {
      ...active,
      status: description(state, active),
      devices: observed(state, active.volume),
    };
  });
  readonly issue = computed(() => conflict(this.state(), disks[2]));
  readonly available = computed(() =>
    disks.filter((d) => description(this.state(), d) === "Ready"),
  );
  /** A disk with a request cannot be chosen again. */
  readonly selection = computed(() =>
    this.checked().without(disks.filter((d) => prior(this.state(), d.device)).map((d) => d.device)),
  );
  readonly selected = computed(() => disks.filter((d) => this.selection().has(d.device)));
  readonly items = computed(() => {
    const query = this.filter().trim().toLowerCase();
    return disks
      .filter((d) =>
        [d.device, d.volume, d.name, d.format].some((v) => v.toLowerCase().includes(query)),
      )
      .map((d): JsySelectionItem => {
        const status = description(this.state(), d);
        const fixed = status !== "Ready" && !this.selection().has(d.device);
        const detail = `${d.device} · ${d.capacity} GB`;
        return {
          id: d.device,
          label: d.name,
          detail: fixed ? detail : `${detail} · ${status}`,
          disabledReason: fixed ? status : undefined,
        };
      });
  });
  private readonly facts = computed(() =>
    review(
      this.state(),
      this.selected(),
      this.selection().hidden(this.items().map((item) => item.id)),
    ),
  );
  /** Every change of the facts gets a new number, so an old approval never fits. */
  readonly plan = linkedSignal<Omit<JsyReviewSnapshot, "reviewId">, JsyReviewSnapshot>({
    source: this.facts,
    computation: (facts, last) => ({ ...facts, reviewId: (last?.value.reviewId ?? 0) + 1 }),
  });
  readonly recorded = computed(() =>
    this.state().attempts.reduce((n, attempt) => n + attempt.rows.length, 0),
  );
  readonly results = computed(() => {
    const state = this.state();
    return [...state.attempts].reverse().map((attempt) => ({
      time: attempt.time,
      parent: attempt.parent,
      release: !!state.run && !state.released && attempt.rows.some((row) => row.result === "busy"),
      snapshot: {
        target,
        attemptId: attempt.id,
        revision: state.revision,
        items: attempt.rows.map((row) => outcome(state, attempt, row, !!this.session.problem())),
      },
    }));
  });
  readonly retryConfig: JsyRetryReview = {
    labels: retryLabels,
    plan: (request) => ({
      ...review(this.state(), request.ids.map(disk), [], request.attemptId),
      reviewId: request.revision,
    }),
  };

  constructor() {
    void this.session.load().then((saved) => {
      if (saved) {
        this.checked.set(JsySelection.none);
        if (!location.hash) {
          history.replaceState(null, "", this.address("history"));
          this.history.set(true);
        }
      }
    });
  }

  address(page: "disks" | "history") {
    return `${location.pathname}${location.search}#${page}`;
  }

  /** Another address, from the menu, a link or the Back button. */
  arrive() {
    this.history.set(location.hash === "#history");
    afterNextRender(() => this.destination()?.nativeElement.focus(), { injector: this.injector });
  }

  /** Leads to another page, for example to the result of a change. Back returns. */
  go(page: "disks" | "history") {
    if (location.hash !== `#${page}`) history.pushState(null, "", this.address(page));
    this.arrive();
  }

  /** An approval waits for a change that is still being saved. Then it has to fit what is there. */
  async connect(id: number) {
    await this.session.idle();
    const plan = this.plan();
    if (id !== plan.reviewId || !plan.allowed || plan.blockers?.length) return this.refuse();
    await this.submit(this.selected());
  }

  async retry(request: JsyRetryRequest) {
    await this.session.idle();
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
      return this.refuse();
    await this.submit(request.ids.map(disk), source.id);
  }

  private refuse() {
    this.notify.show({
      id: "refused",
      title: "Nothing was connected",
      message: "The facts changed while you confirmed. Look at them and review again.",
      tone: "warning",
    });
  }

  private async submit(disks: Disk[], parent?: string) {
    const targets = disks.map(({ device, volume }) => ({ device, volume }));
    if (await this.session.save({ kind: "submit", time: Date.now(), targets, parent })) {
      this.checked.set(JsySelection.none);
      this.filter.set("");
      this.go("history");
    }
  }

  /** A check only asks, so a press during another change waits for it. Then it has to fit what is there. */
  async check(request: JsyOutcomeRequest) {
    await this.session.idle();
    const state = this.state();
    const attempt = state.attempts.find((a) => a.id === request.attemptId);
    const row = attempt?.rows.find(
      (r) => r.request.id === request.stageId && r.request.device === request.itemId,
    );
    if (
      request.target !== target ||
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

  async reset() {
    const { revision } = this.state();
    const confirmed = await this.confirm.ask({
      title: "Reset the simulation?",
      message: "This clears the attempts in this browser and starts a new simulation.",
      consequences: ["The connector keeps its earlier records."],
      tone: "negative",
      labels: { confirm: "Clear history and reset", cancel: "Keep history" },
      run: async () => {
        if (!(await this.session.save({ kind: "reset" }, revision)))
          throw new Error("The history changed. Keep it and look at the latest results first.");
      },
    });
    if (!confirmed) return;
    this.settings.set(false);
    this.checked.set(defaults());
    this.inspected.set(null);
    this.filter.set("");
    this.go("disks");
  }
}
