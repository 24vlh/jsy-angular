import { JsyButton, JsyDialog, JsyIcon } from "@24vlh/jsy-angular";
import {
  JsyLiveLog,
  type JsyLogSnapshot,
  JsyMetric,
  JsyReview,
} from "@24vlh/jsy-angular/operations";
import core from "@24vlh/jsy-css/icons/core.json";
import social from "@24vlh/jsy-css/icons/social.json";
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  Injector,
  inject,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { Account } from "./account";
import {
  accept,
  type Blocker,
  blockers,
  type Command,
  canReverse,
  current,
  empty,
  lifetime,
  observe,
  type Problem,
  problems,
  resume,
  type Session,
  validProposal,
} from "./panel";
import { logLabels, metrics, progress, review, reviewLabels, time } from "./presentation";
import { ClientProfile } from "./profile";
import {
  approveProfile,
  type Condition,
  conditions,
  initialProfile,
  observeRole,
  type Profile,
  type ProfileChange,
  type Role,
  restoreProfile,
  roles,
  sampleRole,
} from "./profile-state";
import { SessionList } from "./session-list";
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

import { RemoteAccess } from "./trust";
import { reportCertificate, type Trust } from "./trust-state";

const key = "gateway-simulation-v1";

@Component({
  selector: "panel-workspace",
  providers: [SessionList],
  imports: [
    JsyIcon,
    Account,
    ClientProfile,
    RemoteAccess,
    JsyButton,
    JsyDialog,
    JsyLiveLog,
    JsyMetric,
    JsyReview,
  ],
  templateUrl: "./app.html",
})
export class PanelApp {
  readonly icons = core;
  readonly social = social;
  protected readonly sessionList = inject(SessionList);
  readonly signedOut = output<void>();
  protected readonly accountOpen = signal(false);
  protected readonly routes = signal<Trust | null>(null);
  protected readonly remoteOpen = signal(false);
  private readonly remoteButton = viewChild<ElementRef<HTMLButtonElement>>("remoteButton");
  protected openRemote() {
    const report = this.report();
    if (!report || this.problem() || this.pending()) return;
    if (!this.routes())
      this.routes.set(reportCertificate(null, report, "renewed", report.observedAt));
    this.remoteOpen.set(true);
  }
  protected closeRemote() {
    this.remoteOpen.set(false);
    afterNextRender(() => this.remoteButton()?.nativeElement.focus(), { injector: this.injector });
  }
  private readonly accountButton = viewChild<ElementRef<HTMLButtonElement>>("accountButton");
  protected leaveAccount(destination: "overview" | "services") {
    this.accountOpen.set(false);
    if (destination === "services" && !this.problem() && !this.pending())
      this.profileOpen.set(true);
    else
      afterNextRender(() => this.accountButton()?.nativeElement.focus(), {
        injector: this.injector,
      });
  }
  private readonly injector = inject(Injector);
  private readonly next = viewChild<ElementRef<HTMLButtonElement>>("next");
  private readonly summary = viewChild<ElementRef<HTMLElement>>("summary");
  private readonly session = signal<Session>(empty);
  protected readonly profile = signal<Profile | null>(null);
  protected readonly profileOpen = signal(false);
  protected readonly conditions = Object.entries(conditions);
  protected readonly roles = roles;
  protected readonly profileAllowed = computed(
    () =>
      !this.problem() &&
      !this.pending() &&
      this.fault() === "none" &&
      this.report()?.release.allowed.update === true &&
      !this.expired(),
  );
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
    if (!r || this.pending() || this.profile()?.verifying) return false;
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
        if ("profile" in saved) {
          const profile = restoreProfile(saved.profile, Date.now());
          this.profile.set(profile);
          if (profile.verifying && !pending) this.profileOpen.set(true);
        }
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
      this.profile()?.verifying ||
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

  focusSummary() {
    this.summary()?.nativeElement.focus();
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

  private save(
    session: Session,
    job = session.pending ? this.job : null,
    profile = this.profile(),
  ) {
    if (!session.last) return false;
    if (!profile) profile = initialProfile(session.last);
    if (session.pending || (session.last.boot !== this.report()?.boot && this.report())) {
      profile = { ...profile, reports: { Directory: null, Relay: null } };
    }
    try {
      sessionStorage.setItem(key, JSON.stringify({ ...session, job, profile }));
      this.job = job;
      this.profile.set(profile);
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
    if (this.problem() || this.profile()?.verifying) return;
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

  protected switchView() {
    this.profileOpen.update((open) => !open);
    if (!this.profileOpen()) this.focusNext();
  }

  protected checkRole(role: string, condition: string = "current") {
    this.settings.set(false);
    const now = Date.now();
    this.now.set(now);
    const profile = this.profile();
    const gateway = this.report();
    if (
      !profile ||
      !gateway ||
      !this.profileOpen() ||
      this.problem() ||
      this.pending() ||
      !current(gateway, now) ||
      !roles.includes(role as Role) ||
      !Object.hasOwn(conditions, condition)
    )
      return;
    const value = sampleRole(profile, gateway, role as Role, condition as Condition, now);
    const next = observeRole(profile, gateway, role as Role, value, now);
    if (this.save(this.session(), null, next)) {
      this.record(role, `Revision ${value.revision} · ${conditions[condition as Condition]}`);
      if (profile.verifying && !next.verifying)
        this.record("Profile", `Both roles verified revision ${next.revision}.`);
    }
  }

  protected applyProfile(request: ProfileChange) {
    this.now.set(Date.now());
    const profile = this.profile();
    const gateway = this.report();
    if (!profile || !gateway || !this.profileOpen() || !this.profileAllowed()) return;
    try {
      const changed = approveProfile(
        profile,
        gateway,
        request,
        this.now(),
        gateway.observedAt + lifetime,
      );
      if (this.save(this.session(), null, changed))
        this.record("Profile", `Revision ${changed.revision} saved. Check Directory and Relay.`);
    } catch {
      this.problem.set("stale");
    }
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
      this.profile.set(null);
      this.routes.set(null);
      this.remoteOpen.set(false);
      this.profileOpen.set(false);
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
