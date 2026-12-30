export const lifetime = 90_000;
export const blockers = {
  none: "",
  dependency: "Relay needs Transport 3.2 or later. Upgrade Transport before updating Relay.",
  configuration: "Two routes use port 8080. Assign a different port to one route before updating.",
  rollback: "The previous build is missing. Restore the rollback copy before updating.",
  release: "The available build needs system 2.0. Select a compatible build for system 1.8.",
};
export type Blocker = keyof typeof blockers;
export type Change = "update" | "rollback";
export type Command = Change | "restart";
export type Recovery = "clear" | "interrupted" | "repairing" | "advisory";
export interface Release {
  recovery: Recovery;
  allowed: Record<Command, boolean>;
  deployment: number | null;
  reversible: boolean;
  receipt: {
    id: number;
    command: Change;
    original: number | null;
    outcome: "applied" | "failed";
  } | null;
}

export interface Proposal {
  mode: "review";
  operatorSession: string;
  command: Command;
  target: string;
  revision: number;
  from: string;
  to: string;
  original: number | null;
}

export interface Report {
  schema: 1;
  device: "GW-07";
  system: "1.8.0";
  sequence: number;
  observedAt: number;
  boot: number;
  access: "ready" | "checking";
  cpu: number;
  memory: number;
  uptime: number;
  service: "Relay";
  running: "2.4.0" | "2.5.0";
  available: "2.5.0";
  blocker: Blocker;
  release: Release;
}

export interface Pending {
  command: Command;
  original: number | null;
  acceptedAt: number;
  sequence: number;
  boot: number;
}

export interface Session {
  last: Report | null;
  pending: Pending | null;
  // Only an update verified by this tab can become the origin of a reversal.
  verified: number | null;
}

export const empty: Session = { last: null, pending: null, verified: null };

export const problems = {
  access: "Operator access is not ready. Wait for the gateway to finish starting and reconnect.",
  offline: "No response from GW-07. Check the connection and reconnect.",
  identity: "Another gateway answered. Check the destination and reconnect to GW-07.",
  system:
    "Unsupported system release. Load the panel for that release or restore system 1.8.0 on GW-07.",
  contract:
    "The report is incomplete or incompatible. Reload the matching panel and request a new report.",
  stale: "The report is too old or out of order. Request a fresh report from GW-07.",
  receipt:
    "The release result belongs to a different operation. Request a matching report before continuing.",
  storage:
    "This tab cannot read or save its simulation. Check browser storage or start a new simulation.",
};
export type Problem = keyof typeof problems;

function positive(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function validRelease(value: Release | undefined) {
  if (
    !value ||
    !["clear", "interrupted", "repairing", "advisory"].includes(value.recovery) ||
    !value.allowed ||
    typeof value.allowed.update !== "boolean" ||
    typeof value.allowed.restart !== "boolean" ||
    typeof value.allowed.rollback !== "boolean" ||
    (value.deployment !== null && !positive(value.deployment)) ||
    typeof value.reversible !== "boolean" ||
    (value.reversible && !value.deployment)
  )
    return false;
  const receipt = value.receipt;
  return (
    receipt === null ||
    (!!receipt &&
      positive(receipt.id) &&
      (receipt.outcome === "applied" || receipt.outcome === "failed") &&
      ((receipt.command === "update" && receipt.original === null) ||
        (receipt.command === "rollback" &&
          positive(receipt.original) &&
          receipt.original < receipt.id)))
  );
}

function read(raw: unknown): Report | Problem {
  if (raw === null) return "offline";
  if (!raw || typeof raw !== "object") return "contract";
  const r = raw as Partial<Report>;
  if (r.schema !== 1 || !r.device || !r.system) return "contract";
  if (r.device !== "GW-07") return "identity";
  if (r.system !== "1.8.0") return "system";
  if (
    !positive(r.sequence) ||
    !positive(r.observedAt) ||
    !positive(r.boot) ||
    (r.access !== "ready" && r.access !== "checking") ||
    typeof r.cpu !== "number" ||
    !Number.isFinite(r.cpu) ||
    r.cpu < 0 ||
    r.cpu > 100 ||
    typeof r.memory !== "number" ||
    !Number.isFinite(r.memory) ||
    r.memory < 0 ||
    r.memory > 4 ||
    typeof r.uptime !== "number" ||
    !Number.isSafeInteger(r.uptime) ||
    r.uptime < 0 ||
    r.service !== "Relay" ||
    r.available !== "2.5.0" ||
    (r.running !== "2.4.0" && r.running !== "2.5.0") ||
    typeof r.blocker !== "string" ||
    !Object.hasOwn(blockers, r.blocker) ||
    !validRelease(r.release)
  )
    return "contract";
  return r as Report;
}

export function current(report: Report, now: number) {
  return report.observedAt <= now && now < report.observedAt + lifetime;
}

// Reconnecting, a changed version in an old report and a successful command
// response are all insufficient. Only a new observation can retire a request.
export function observe(state: Session, raw: unknown, now: number): Session | Problem {
  const report = read(raw);
  if (typeof report === "string") return report;
  const { last, pending } = state;
  if (
    !current(report, now) ||
    (last &&
      (report.sequence <= last.sequence ||
        report.observedAt <= last.observedAt ||
        report.boot < last.boot ||
        (report.boot === last.boot && report.uptime < last.uptime))) ||
    (pending && report.observedAt <= pending.acceptedAt)
  )
    return "stale";

  if ((pending?.command !== "restart" || report.boot === pending.boot) && report.access !== "ready")
    return "access";
  const { receipt, deployment, reversible } = report.release;
  const next: Session = {
    last: report,
    pending,
    verified:
      state.verified === deployment &&
      receipt?.id === deployment &&
      receipt?.outcome === "applied" &&
      receipt.command === "update" &&
      reversible &&
      report.running === "2.5.0"
        ? state.verified
        : null,
  };
  if (!pending) return next;
  if (pending.command === "restart") {
    // A second probe must reach the same new boot.
    if (report.access === "ready" && report.boot > pending.boot && report.boot === last?.boot)
      next.pending = null;
    return next;
  }
  if (!receipt || receipt.id < pending.sequence) {
    // During a hold the gateway can repeat its previous receipt. A different
    // old result is unrelated, even when the version happens to match.
    const known = last?.release.receipt;
    if (
      receipt &&
      (receipt.id !== known?.id ||
        receipt.command !== known.command ||
        receipt.outcome !== known.outcome ||
        receipt.original !== known.original)
    )
      return "receipt";
    if (report.running !== last?.running || deployment !== last.release.deployment)
      return "receipt";
    return next;
  }
  if (
    receipt.id !== pending.sequence ||
    receipt.command !== pending.command ||
    receipt.original !== pending.original
  )
    return "receipt";
  if (receipt.outcome === "failed") return { ...next, pending: null, verified: null };

  // A package receipt and the running service can disagree during a restart.
  // Never infer the deployed version from the requested change.
  if (pending.command === "update" && report.running === "2.5.0" && deployment === receipt.id)
    return { ...next, pending: null, verified: reversible ? receipt.id : null };
  if (pending.command === "rollback" && report.running === "2.4.0" && deployment === null)
    return { ...next, pending: null, verified: null };
  if (report.running !== last?.running || deployment !== last.release.deployment) return "receipt";
  return next;
}

export function canReverse(state: Session) {
  const { last, verified, pending } = state;
  return (
    !!last &&
    !pending &&
    !!verified &&
    verified === last.release.deployment &&
    last.running === "2.5.0" &&
    last.release.reversible &&
    last.release.allowed.rollback &&
    last.blocker !== "rollback" &&
    last.release.receipt?.id === verified &&
    last.release.receipt.command === "update" &&
    last.release.receipt.outcome === "applied"
  );
}

// Reads are direct. Only a matching proposal for the current operator and
// report may enter the review component. Repeat this check on submission.
export function validProposal(
  state: Session,
  command: Command,
  operatorSession: string,
  raw: unknown,
): raw is Proposal {
  const { last } = state;
  if (
    !last ||
    state.pending ||
    !operatorSession ||
    !raw ||
    typeof raw !== "object" ||
    !Object.hasOwn(last.release.allowed, command) ||
    !last.release.allowed[command] ||
    (command === "rollback" && !canReverse(state)) ||
    (command === "update" && last.running === last.available)
  )
    return false;
  const p = raw as Partial<Proposal>;
  if (
    p.mode !== "review" ||
    p.operatorSession !== operatorSession ||
    p.command !== command ||
    p.revision !== last.sequence ||
    p.original !== (command === "rollback" ? state.verified : null)
  )
    return false;
  if (command === "restart")
    return p.target === last.device && p.from === String(last.boot) && p.to === "new boot";
  return (
    p.target === `${last.device}/${last.service}` &&
    p.from === last.running &&
    p.to === (command === "update" ? last.available : "2.4.0")
  );
}

export function accept(
  state: Session,
  command: Command,
  reviewId: number,
  now: number,
  operatorSession: string,
  proposal: unknown,
) {
  const { last } = state;
  if (
    !last ||
    !validProposal(state, command, operatorSession, proposal) ||
    last.sequence !== reviewId ||
    !current(last, now) ||
    last.access !== "ready" ||
    (command === "update" && last.blocker !== "none")
  ) {
    throw new Error("Review the current report before submitting.");
  }
  return {
    last,
    verified: command === "restart" ? state.verified : null,
    pending: {
      command,
      original: proposal.original,
      acceptedAt: now,
      sequence: last.sequence,
      boot: last.boot,
    },
  };
}

// Stored reports only supply a baseline. Opening the panel still requires a fresh read.
export function resume(raw: unknown, now: number): Session {
  const { last: saved, pending, verified } = raw as Session;
  const last = read(saved);
  if (typeof last !== "string" && last.observedAt <= now) {
    if (
      verified !== null &&
      (!positive(verified) ||
        verified >= last.sequence ||
        last.running !== "2.5.0" ||
        verified !== last.release.deployment ||
        !last.release.reversible ||
        last.release.receipt?.command !== "update" ||
        last.release.receipt.outcome !== "applied" ||
        last.release.receipt.id !== verified)
    )
      throw new Error("Invalid release origin.");
    if (pending === null) return { last, pending, verified };
    if (
      pending &&
      ((pending.command === "rollback" &&
        positive(pending.original) &&
        pending.original < pending.sequence) ||
        ((pending.command === "update" || pending.command === "restart") &&
          pending.original === null)) &&
      positive(pending.acceptedAt) &&
      pending.acceptedAt <= now &&
      positive(pending.boot) &&
      pending.boot <= last.boot &&
      positive(pending.sequence) &&
      pending.sequence <= last.sequence &&
      (pending.sequence === last.sequence
        ? pending.acceptedAt >= last.observedAt && pending.boot === last.boot
        : pending.acceptedAt < last.observedAt) &&
      (pending.command === "restart" ||
        (verified === null &&
          (pending.command === "update"
            ? last.running !== last.available
            : last.running === "2.5.0" && last.release.deployment === pending.original)))
    )
      return { last, pending, verified };
  }
  throw new Error("Invalid simulation record.");
}
