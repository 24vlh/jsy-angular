import type {
  JsyLogLabels,
  JsyMetricSnapshot,
  JsyReviewLabels,
  JsyReviewSnapshot,
} from "@24vlh/jsy-angular/operations";
import { blockers, type Command, current, lifetime, type Pending, type Report } from "./panel";

const clock = new Intl.DateTimeFormat("en-GB", { timeStyle: "medium" });
export function time(ms: number) {
  return clock.format(ms);
}

function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  if (hours) return `${hours} h ${minutes} min`;
  return minutes ? `${minutes} min` : `${seconds} s`;
}

export function metrics(report: Report, now: number): JsyMetricSnapshot[] {
  const { device, observedAt } = report;
  const elapsed = Math.floor((now - observedAt) / 1000);
  const age = elapsed < 5 ? "Just now" : `${duration(elapsed)} ago`;
  function one(label: string, value: string | number, unit?: string): JsyMetricSnapshot {
    return {
      sourceId: `${device}/${label}`,
      source: device,
      label,
      ...(current(report, now)
        ? { availability: "current" as const, status: "Current" }
        : { availability: "stale" as const, status: "Expired", reason: "Last observation" }),
      reading: {
        value,
        unit,
        time: time(observedAt),
        observedAt: new Date(observedAt).toISOString(),
        age,
      },
    };
  }
  return [
    one("Processor", report.cpu, "%"),
    one("Memory", report.memory, "GB"),
    one("Uptime", duration(report.uptime)),
  ];
}

export function review(report: Report, command: Command): JsyReviewSnapshot {
  const update = command === "update";
  const rollback = command === "rollback";
  return {
    reviewId: report.sequence,
    target: "Harbour gateway · GW-07",
    actor: "Operator",
    revision: `Report ${report.sequence} · ${time(report.observedAt)}`,
    expiresAt: report.observedAt + lifetime,
    scope: rollback
      ? `Reverse Relay update #${report.release.deployment}`
      : update
        ? "Relay service"
        : "Maintenance",
    changes: [
      command !== "restart"
        ? {
            label: "Relay",
            current: report.running,
            proposed: rollback ? "2.4.0" : report.available,
          }
        : { label: "System 1.8.0", current: `Boot ${report.boot}`, proposed: "New boot" },
    ],
    consequences: rollback
      ? [
          "Relay stops briefly while the previous build is restored.",
          "Check that Relay is running 2.4.0 before resuming work.",
        ]
      : update
        ? [
            "The stable channel supplies the update. Relay stops briefly.",
            report.blocker === "rollback"
              ? "Rollback is unavailable."
              : `The previous release stays available for rollback. Check that ${report.available} starts.`,
          ]
        : [
            "All services stop and the panel loses access.",
            "Reconnect and verify the boot number and access before resuming work.",
          ],
    blockers: update && report.blocker !== "none" ? [blockers[report.blocker]] : [],
    allowed: report.access === "ready" && report.release.allowed[command],
  };
}

export function reviewLabels(command: Command): JsyReviewLabels {
  const update = command === "update";
  return {
    open: command === "rollback" ? "Review rollback" : update ? "Review update" : "Review restart",
    title: command === "rollback" ? "Roll back Relay" : update ? "Update Relay" : "Restart gateway",
    confirm:
      command === "rollback" ? "Restore 2.4.0" : update ? "Install update" : "Restart gateway",
    cancel: "Cancel",
    current: "Current",
    proposed: "Proposed",
    inspect: "Check report",
    stale: "The report changed. Close this review and check the new report.",
    expired: "The report expired. Cancel and refresh the report.",
    denied: "Wait for access to return.",
    type: (phrase) => `Type ${phrase} to continue.`,
  };
}

export function progress(report: Report, pending: Pending) {
  const accepted = report.sequence === pending.sequence;
  if (pending.command !== "restart" && !report.release.allowed[pending.command]) {
    return {
      action: "Check recovery",
      message: "The release is on hold. Check recovery before verifying Relay.",
    };
  }
  if (pending.command === "rollback")
    return {
      action: "Check restored version",
      message: accepted
        ? `Rollback accepted for update #${pending.original}. Last observed version was ${report.running}.`
        : `Relay is still running ${report.running}. Check again for 2.4.0.`,
    };
  if (pending.command === "update")
    return {
      action: "Check version",
      message: accepted
        ? `Update accepted. Last observed version was ${report.running}.`
        : `Relay is still running ${report.running}. Check again for ${report.available}.`,
    };
  if (accepted)
    return {
      action: "Reconnect",
      message: `Restart accepted. Connection lost. Last boot was ${pending.boot}.`,
    };
  if (report.boot === pending.boot)
    return {
      action: "Check boot",
      message: `GW-07 responded with boot ${report.boot}. A new boot is still unconfirmed.`,
    };
  return {
    action: "Check access",
    message: `Boot ${report.boot} confirmed. Waiting for operator access.`,
  };
}

export const logLabels: JsyLogLabels = {
  region: "Gateway activity",
  pause: "Pause",
  resume: "Resume",
  following: "Following",
  paused: (n) => `Paused · ${n} new`,
  expired: (n) => `${n} earlier entries removed`,
  empty: "No activity yet.",
};
