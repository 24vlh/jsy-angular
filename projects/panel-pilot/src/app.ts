import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import {
  JsyLiveLog,
  type JsyLogSnapshot,
  JsyMetric,
  JsyReview,
} from "@24vlh/jsy-angular/operations";
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  Injector,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import {
  accept,
  type Blocker,
  blockers,
  type Command,
  current,
  empty,
  observe,
  type Problem,
  problems,
  resume,
  type Session,
} from "./panel";
import { logLabels, metrics, progress, review, reviewLabels, time } from "./presentation";
import { type Scenario, sample, scenarios } from "./simulator";

const key = "gateway-simulation-v1";

@Component({
  selector: "panel-app",
  imports: [JsyButton, JsyDialog, JsyLiveLog, JsyMetric, JsyReview],
  templateUrl: "./app.html",
})
export class PanelApp {
  private readonly injector = inject(Injector);
  private readonly next = viewChild<ElementRef<HTMLButtonElement>>("next");
  private readonly summary = viewChild<ElementRef<HTMLElement>>("summary");
  private readonly session = signal<Session>(empty);
  protected readonly problem = signal<Problem | null>(null);
  protected readonly problems = problems;
  protected readonly blockers = blockers;
  protected readonly settings = signal(false);
  protected readonly scenarios = Object.entries(scenarios);
  protected readonly report = computed(() => this.session().last);
  protected readonly pending = computed(() => this.session().pending);
  protected readonly now = signal(Date.now());
  protected readonly expired = computed(() => {
    const r = this.report();
    return r && !current(r, this.now());
  });
  protected readonly readings = computed(() => {
    const r = this.report();
    return r ? metrics(r, this.now()) : [];
  });
  protected readonly update = computed(() => review(this.requiredReport(), "update"));
  protected readonly restart = computed(() => review(this.requiredReport(), "restart"));
  protected readonly updateLabels = reviewLabels("update");
  protected readonly restartLabels = reviewLabels("restart");
  protected readonly time = time;
  protected readonly step = computed(() => {
    const request = this.pending();
    return request ? progress(this.requiredReport(), request) : null;
  });
  protected readonly logLabels = logLabels;
  protected readonly log = signal<JsyLogSnapshot>({ streamId: "gateway", total: 0, entries: [] });
  protected readonly result = signal("");
  protected readonly blocker = signal<Blocker>("none");

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    try {
      const record = sessionStorage.getItem(key);
      if (record) {
        const session = resume(JSON.parse(record), Date.now());
        this.session.set(session);
        this.blocker.set(this.requiredReport().blocker);
      }
    } catch {
      this.problem.set("storage");
      return;
    }
    const start = new URLSearchParams(location.search).get("start") ?? "";
    this.refresh(
      !this.report() && Object.hasOwn(scenarios, start) ? (start as Scenario) : "normal",
      false,
    );
  }

  private requiredReport() {
    const report = this.report();
    if (!report) throw new Error("Missing gateway report.");
    return report;
  }

  private focusNext() {
    afterNextRender(() => (this.next() ?? this.summary())?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  private record(source: string, message: string) {
    this.log.update(({ streamId, total, entries }) => {
      const entry = { sequence: total + 1, source, time: time(this.now()), message };
      return { streamId, total: total + 1, entries: [...entries.slice(-49), entry] };
    });
  }

  private save(session: Session) {
    try {
      sessionStorage.setItem(key, JSON.stringify(session));
    } catch {
      this.problem.set("storage");
      return false;
    }
    this.session.set(session);
    this.problem.set(null);
    return true;
  }

  protected refresh(scenario: Scenario = "normal", focus = true) {
    if (this.problem() === "storage") return;
    const now = Date.now();
    this.now.set(now);
    const previous = this.pending();
    const response = sample(this.session(), now, scenario, this.blocker());
    const next = observe(this.session(), response, now);
    this.result.set("");
    if (typeof next === "string") {
      this.problem.set(next);
      this.record("Report", problems[next]);
    } else if (this.save(next)) {
      const report = this.requiredReport();
      const step = this.step();
      if (step) this.record("Gateway", step.message);
      else if (previous) {
        const verified =
          previous.command === "update"
            ? `Relay ${report.running} verified on GW-07.`
            : `Restart verified. Boot ${previous.boot} changed to ${report.boot} and operator access works.`;
        this.result.set(verified);
        this.record("Gateway", verified);
      } else {
        this.record("Gateway", `GW-07 verified. Boot ${report.boot}, access ${report.access}.`);
      }
    }
    if (focus) this.focusNext();
  }

  protected approve(command: Command, id: number) {
    if (this.problem()) return;
    const now = Date.now();
    this.now.set(now);
    this.result.set("");
    try {
      const accepted = accept(this.session(), command, id, now);
      if (this.save(accepted))
        this.record("Operator", progress(this.requiredReport(), accepted.pending).message);
    } catch {
      this.problem.set("stale");
    }
    this.focusNext();
  }

  protected simulate(scenario: string, blocker: string, reset = false) {
    this.settings.set(false);
    if (reset) {
      try {
        sessionStorage.removeItem(key);
      } catch {
        this.problem.set("storage");
        return;
      }
      this.session.set(empty);
      this.problem.set(null);
      this.log.set({ streamId: crypto.randomUUID(), total: 0, entries: [] });
      history.replaceState(null, "", location.pathname);
    }
    if (!Object.hasOwn(scenarios, scenario) || !Object.hasOwn(blockers, blocker)) return;
    this.blocker.set(blocker as Blocker);
    this.refresh(scenario as Scenario);
  }
}
