export const lifetime = 90_000;
export const blockers = {
  none: "",
  dependency: "Relay needs Transport 3.2 or later. Upgrade Transport before updating Relay.",
  configuration: "Two routes use port 8080. Assign a different port to one route before updating.",
  rollback: "The previous build is missing. Restore the rollback copy before updating.",
  release: "The available build needs system 2.0. Select a compatible build for system 1.8.",
};
export type Blocker = keyof typeof blockers;
export type Command = "update" | "restart";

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
}

export interface Pending {
  command: Command;
  acceptedAt: number;
  sequence: number;
  boot: number;
}

export interface Session {
  last: Report | null;
  pending: Pending | null;
}

export const empty: Session = { last: null, pending: null };

export const problems = {
  access: "Operator access is not ready. Wait for the gateway to finish starting and reconnect.",
  offline: "No response from GW-07. Check the connection and reconnect.",
  identity: "Another gateway answered. Check the destination and reconnect to GW-07.",
  system:
    "Unsupported system release. Load the panel for that release or restore system 1.8.0 on GW-07.",
  contract:
    "The report is incomplete or incompatible. Reload the matching panel and request a new report.",
  stale: "The report is too old or out of order. Request a fresh report from GW-07.",
  storage:
    "This tab cannot read or save its simulation. Check browser storage or start a new simulation.",
};
export type Problem = keyof typeof problems;

function positive(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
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
    !Object.hasOwn(blockers, r.blocker)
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
  // Require a second access probe on the same new boot, even if the first
  // report already claimed access. An intervening restart resets this proof.
  const verified =
    report.access === "ready" &&
    (pending?.command === "update"
      ? report.running === report.available
      : pending && report.boot > pending.boot && report.boot === last?.boot);
  return { last: report, pending: verified ? null : pending };
}

export function accept(state: Session, command: Command, reviewId: number, now: number) {
  const { last } = state;
  if (
    !last ||
    state.pending ||
    last.sequence !== reviewId ||
    !current(last, now) ||
    last.access !== "ready" ||
    (command === "update" && (last.blocker !== "none" || last.running === last.available))
  ) {
    throw new Error("Review the current report before submitting.");
  }
  return { last, pending: { command, acceptedAt: now, sequence: last.sequence, boot: last.boot } };
}

// Stored reports only supply a baseline. Opening the panel still requires a fresh read.
export function resume(raw: unknown, now: number): Session {
  const { last: saved, pending } = raw as Session;
  const last = read(saved);
  if (typeof last !== "string" && last.observedAt <= now) {
    if (pending === null) return { last, pending };
    if (
      pending &&
      (pending.command === "update" || pending.command === "restart") &&
      positive(pending.acceptedAt) &&
      pending.acceptedAt <= now &&
      positive(pending.boot) &&
      pending.boot <= last.boot &&
      positive(pending.sequence) &&
      pending.sequence <= last.sequence &&
      (pending.sequence === last.sequence
        ? pending.acceptedAt >= last.observedAt && pending.boot === last.boot
        : pending.acceptedAt < last.observedAt) &&
      (pending.command !== "update" || last.running !== last.available)
    )
      return { last, pending };
  }
  throw new Error("Invalid simulation record.");
}
