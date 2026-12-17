import type { Blocker, Report, Session } from "./panel";

export const scenarios = {
  normal: "Valid report",
  offline: "No response",
  access: "Access unavailable",
  identity: "Different gateway",
  system: "Unsupported system",
  contract: "Malformed report",
  stale: "Cached report",
};
export type Scenario = keyof typeof scenarios;

// This fixture advances only when polled. Rejected samples do not consume a step.
export function sample(
  { last, pending }: Session,
  now: number,
  scenario: Scenario,
  blocker: Blocker,
): unknown {
  if (scenario === "offline") return null;
  const previous = last?.boot ?? 42;
  const firstCheck = pending?.sequence === last?.sequence;
  const restarting = pending?.command === "restart" && !firstCheck && previous === pending.boot;
  const updated = pending?.command === "update" && !firstCheck;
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
    running: updated ? "2.5.0" : (last?.running ?? "2.4.0"),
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
