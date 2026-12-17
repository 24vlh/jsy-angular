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
  canReverse,
  current,
  empty,
  observe,
  type Problem,
  problems,
  resume,
  type Session,
  validProposal,
} from "./panel";
import { logLabels, metrics, progress, review, reviewLabels, time } from "./presentation";
import {
  baseline,
  dispatch,
  type Fault,
  faults,
  type Job,
  prepare,
  type Scenario,
  sample,
  scenarios,
} from "./simulator";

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
  protected readonly faults = Object.entries(faults);
  protected readonly selectedScenario = signal("normal");
  protected readonly proposalMessage = computed(
    () =>
      ({
        action: "The proposed action differs from the requested change.",
        target: "The proposal names a different gateway or service.",
        session: "The proposal belongs to another operator session.",
        revision: "The proposal uses an older report.",
        direct: "The proposal would skip the required review.",
        origin: "The proposal refers to a different update.",
        none: "The proposal could not be validated.",
      })[this.fault()],
  );
  protected readonly fault = signal<Fault>("none");
  protected readonly details = signal(false);
  protected readonly failed = signal(false);
  private operatorSession = crypto.randomUUID();
  private job: Job | null = null;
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
  protected readonly change = computed<"update" | "rollback">(() =>
    this.report()?.running === "2.5.0" ? "rollback" : "update",
  );
  protected readonly reversible = computed(() => canReverse(this.session()));
  protected readonly serviceReview = computed(() => review(this.requiredReport(), this.change()));
  protected readonly serviceLabels = computed(() => reviewLabels(this.change()));
  protected readonly serviceProposal = computed(() => this.prepareChange(this.change()));
  protected readonly restartProposal = computed(() => this.prepareChange("restart"));
  protected readonly rejected = computed(() => {
    const r = this.report();
    if (!r || this.pending()) return false;
    return (
      (r.release.allowed.restart && !this.restartProposal()) ||
      (r.release.allowed[this.change()] &&
        (this.change() === "update" || this.reversible()) &&
        !this.serviceProposal())
    );
  });
  protected readonly serviceStatus = computed(() => {
    const r = this.requiredReport();
    if (this.expired() || this.pending()?.command === "restart") return "Last report";
    if (!r.release.allowed[this.change()]) return "On hold";
    if (this.pending()) return "Verifying change";
    if (this.failed())
      return r.release.receipt?.command === "rollback" ? "Rollback failed" : "Update failed";
    if (this.rejected()) return "Review unavailable";
    if (this.change() === "rollback") return "Up to date";
    return r.blocker === "none" ? "Update available" : "Update blocked";
  });
  protected readonly recoveryLabel = computed(() => {
    const r = this.requiredReport();
    if (this.expired()) return "Refresh required";
    if (!r.release.allowed[this.change()]) return "On hold";
    if (this.pending()) return "Awaiting verification";
    if (r.blocker === "rollback") return "No rollback copy";
    if (this.change() === "update") return "Rollback copy ready";
    return this.serviceProposal() ? "Restore 2.4.0" : "Rollback unavailable";
  });
  protected readonly recovering = computed(() => {
    const status = this.report()?.release.recovery;
    return status === "interrupted" || status === "repairing";
  });
  protected readonly restart = computed(() => review(this.requiredReport(), "restart"));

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
        const saved = JSON.parse(record);
        // Earlier tabs stored the accepted operation without a package receipt.
        // Preserve that request but never infer rollback rights from a version.
        if (
          saved.last &&
          !("release" in saved.last) &&
          !("verified" in saved) &&
          !("job" in saved)
        ) {
          saved.last.release = baseline();
          saved.verified = null;
          if (saved.pending) saved.pending.original = null;
          saved.job =
            saved.pending?.command === "update"
              ? { id: saved.pending.sequence, command: "update", original: null }
              : null;
        }
        const session = resume(saved, Date.now());
        const { pending } = session;
        if (pending && pending.command !== "restart") {
          if (
            !saved.job ||
            saved.job.id !== pending.sequence ||
            saved.job.command !== pending.command ||
            saved.job.original !== pending.original
          )
            throw new Error("Release job mismatch.");
          this.job = saved.job;
        } else if (saved.job !== null) throw new Error("Unexpected release job.");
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

  protected requiresChange(scenario: string) {
    return ["held", "failed", "unrelated", "superseded", "irreversible"].includes(scenario);
  }

  protected canSample(scenario: string) {
    if (["held", "failed", "unrelated"].includes(scenario)) return !!this.job;
    if (["superseded", "irreversible"].includes(scenario)) return this.reversible();
    return true;
  }

  private prepareChange(command: Command) {
    const state = this.session();
    if (
      !state.last ||
      state.pending ||
      !state.last.release.allowed[command] ||
      (command === "rollback" && !canReverse(state))
    )
      return null;
    const proposal = prepare(state.last, command, this.operatorSession, this.fault());
    return validProposal(state, command, this.operatorSession, proposal) ? proposal : null;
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

  private save(session: Session, job = session.pending ? this.job : null) {
    try {
      sessionStorage.setItem(key, JSON.stringify({ ...session, job }));
      this.job = job;
    } catch {
      this.problem.set("storage");
      return false;
    }
    this.session.set(session);
    this.problem.set(null);
    return true;
  }

  protected refresh(scenario: Scenario = "normal", focus = true, fault: Fault = "none") {
    if (this.problem() === "storage") return;
    const now = Date.now();
    this.now.set(now);
    const previous = this.pending();
    const recovering = this.recovering();
    this.fault.set(fault);
    this.failed.set(false);
    const response = sample(this.session(), now, scenario, this.blocker(), this.job);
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
        const failed =
          previous.command !== "restart" && report.release.receipt?.outcome === "failed";
        this.failed.set(failed);
        const verified = failed
          ? `Relay ${previous.command} failed. The running version is ${report.running}.`
          : previous.command === "rollback"
            ? `Rollback verified. Relay ${report.running} is running after reversing update #${previous.original}.`
            : previous.command === "update"
              ? `Relay ${report.running} verified on GW-07.`
              : `Restart verified. Boot ${previous.boot} changed to ${report.boot} and operator access works.`;
        this.result.set(verified);
        this.record("Gateway", verified);
      } else if (this.recovering()) {
        this.record(
          "Release",
          report.release.recovery === "interrupted"
            ? "Release interrupted. Service changes are on hold."
            : "Repair in progress. Waiting for a new report.",
        );
      } else if (recovering && report.release.recovery === "clear") {
        this.result.set("Release recovery verified. Check the current actions before continuing.");
        this.record("Release", this.result());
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
      const proposal = command === "restart" ? this.restartProposal() : this.serviceProposal();
      if (!proposal) throw new Error("Missing proposal.");
      const accepted = accept(this.session(), command, id, now, this.operatorSession, proposal);
      if (this.save(accepted, dispatch(proposal)))
        this.record("Operator", progress(this.requiredReport(), accepted.pending).message);
    } catch {
      this.problem.set("stale");
    }
    this.focusNext();
  }

  protected simulate(scenario: string, blocker: string, fault: string, reset = false) {
    this.settings.set(false);
    if (reset) {
      try {
        sessionStorage.removeItem(key);
      } catch {
        this.problem.set("storage");
        return;
      }
      this.session.set(empty);
      this.details.set(false);
      this.operatorSession = crypto.randomUUID();
      this.job = null;
      this.problem.set(null);
      this.log.set({ streamId: crypto.randomUUID(), total: 0, entries: [] });
      history.replaceState(null, "", location.pathname);
    }
    if (
      !Object.hasOwn(scenarios, scenario) ||
      !Object.hasOwn(blockers, blocker) ||
      !Object.hasOwn(faults, fault)
    )
      return;
    this.blocker.set(blocker as Blocker);
    this.refresh(scenario as Scenario, true, fault as Fault);
  }
}
