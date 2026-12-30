import type {
  Blocker,
  Change,
  Command,
  Proposal,
  Recovery,
  Release,
  Report,
  Session,
} from "./panel";

export const scenarios = {
  normal: "Valid report",
  offline: "No response",
  access: "Access unavailable",
  identity: "Different gateway",
  system: "Unsupported system",
  contract: "Malformed report",
  stale: "Cached report",
  interrupted: "Interrupted release",
  advisory: "Release warning only",
  failed: "Change failed",
  irreversible: "Rollback copy retired",
  superseded: "Replacement deployment",
  held: "Service still starting",
  unrelated: "Unrelated receipt",
};
export type Scenario = keyof typeof scenarios;

export const faults = {
  none: "Matching proposal",
  action: "Wrong action",
  target: "Wrong target",
  session: "Previous session",
  revision: "Old report",
  direct: "Skip review",
  origin: "Unrelated update",
};
export type Fault = keyof typeof faults;

// Prepare each change separately. The client treats this response as untrusted.
export function prepare(
  report: Report,
  command: Command,
  operatorSession: string,
  fault: Fault,
): unknown {
  const proposal: Proposal = {
    mode: "review",
    operatorSession,
    command,
    revision: report.sequence,
    target: command === "restart" ? report.device : `${report.device}/${report.service}`,
    from: command === "restart" ? String(report.boot) : report.running,
    to: command === "restart" ? "new boot" : command === "update" ? report.available : "2.4.0",
    original: command === "rollback" ? report.release.deployment : null,
  };
  switch (fault) {
    case "action":
      return { ...proposal, command: command === "restart" ? "update" : "restart" };
    case "target":
      return { ...proposal, target: "GW-08/Relay" };
    case "session":
      return { ...proposal, operatorSession: "expired" };
    case "revision":
      return { ...proposal, revision: report.sequence - 1 };
    case "direct":
      return { ...proposal, mode: "direct" };
    case "origin":
      return { ...proposal, original: report.sequence + 1 };
    default:
      return proposal;
  }
}

// The simulated package manager receives one job on confirmation. The service
// reports its own running deployment on a later read, after the package receipt.
export interface Job {
  id: number;
  command: Change;
  original: number | null;
}
export function dispatch(proposal: Proposal): Job | null {
  return proposal.command === "restart"
    ? null
    : { id: proposal.revision, command: proposal.command, original: proposal.original };
}

function policy(recovery: Recovery) {
  const unlocked = recovery === "clear" || recovery === "advisory";
  return { update: unlocked, rollback: unlocked, restart: recovery !== "repairing" };
}

export function baseline(): Release {
  return {
    recovery: "clear",
    allowed: policy("clear"),
    deployment: null,
    reversible: false,
    receipt: null,
  };
}

function readService(last: Report | null, job: Job | null, scenario: Scenario) {
  const prior = last?.release ?? baseline();
  let running = last?.running ?? "2.4.0";
  const recovery: Recovery =
    scenario === "interrupted"
      ? "interrupted"
      : prior.recovery === "interrupted"
        ? "repairing"
        : scenario === "advisory"
          ? "advisory"
          : "clear";
  const release: Release = { ...prior, recovery, allowed: policy(recovery) };
  if (job && release.allowed[job.command]) {
    if (scenario === "unrelated") release.receipt = { ...job, id: job.id + 1, outcome: "applied" };
    else if (scenario === "failed") release.receipt = { ...job, outcome: "failed" };
    else if (prior.receipt?.id !== job.id) release.receipt = { ...job, outcome: "applied" };
    else if (scenario !== "held" && prior.receipt.outcome === "applied") {
      running = job.command === "update" ? "2.5.0" : "2.4.0";
      release.deployment = job.command === "update" ? job.id : null;
      release.reversible = job.command === "update";
    }
  }
  if (scenario === "irreversible") release.reversible = false;
  if (scenario === "superseded" && !job && running === "2.5.0") {
    release.deployment = last?.sequence ?? 1;
    release.receipt = null;
    release.reversible = false;
  }
  return { running, release };
}

// This fixture advances only when polled. Rejected samples do not consume a step.
export function sample(
  { last, pending }: Session,
  now: number,
  scenario: Scenario,
  blocker: Blocker,
  job: Job | null = null,
): unknown {
  if (scenario === "offline") return null;
  const previous = last?.boot ?? 42;
  const firstCheck = pending?.sequence === last?.sequence;
  const restarting = pending?.command === "restart" && !firstCheck && previous === pending.boot;
  const sequence = (last?.sequence ?? 0) + 1;
  const report: Report = {
    schema: 1,
    device: "GW-07",
    system: "1.8.0",
    sequence,
    observedAt: now,
    boot: restarting ? previous + 1 : previous,
    access: restarting ? "checking" : "ready",
    cpu: restarting ? 68 : 24 + (((sequence - 1) * 7) % 19),
    memory: restarting ? 0.9 : 1.6,
    uptime: restarting
      ? 4
      : last
        ? last.uptime + Math.floor((now - last.observedAt) / 1000)
        : 22320,
    service: "Relay",
    ...readService(last, job, scenario),
    available: "2.5.0",
    blocker,
  };
  switch (scenario) {
    case "access":
      return { ...report, access: "checking" };
    case "identity":
      return { ...report, device: "GW-08" };
    case "system":
      return { ...report, system: "2.0.0" };
    case "contract":
      return { ...report, cpu: null };
    case "stale":
      return last ?? { ...report, observedAt: now - 120_000 };
    default:
      return report;
  }
}
