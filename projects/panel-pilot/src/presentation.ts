import type { JsyReviewLabels } from "@24vlh/jsy-angular";
import type { JsyMetricSnapshot, JsyReviewSnapshot } from "@24vlh/jsy-angular/operations";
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

export const reviewLabels: Record<Command, Partial<JsyReviewLabels>> = {
  update: { open: "Review update", title: "Update Relay", confirm: "Install update" },
  rollback: { open: "Review rollback", title: "Roll back Relay", confirm: "Restore 2.4.0" },
  restart: { open: "Review restart", title: "Restart gateway", confirm: "Restart gateway" },
};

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
        ? `The rollback of update #${pending.original} is running. The last report still said ${report.running}.`
        : `Relay is still running ${report.running}. Check again for 2.4.0.`,
    };
  if (pending.command === "update")
    return {
      action: "Check version",
      message: accepted
        ? `The update is running. The last report still said ${report.running}.`
        : `Relay is still running ${report.running}. Check again for ${report.available}.`,
    };
  if (accepted)
    return {
      action: "Reconnect",
      message: "The gateway is restarting. Reconnect to see whether it is back.",
    };
  if (report.boot === pending.boot)
    return {
      action: "Check boot",
      message: `GW-07 responded with boot ${report.boot}. It has not restarted yet. Check again.`,
    };
  return {
    action: "Check access",
    message: `Boot ${report.boot} confirmed. Waiting for operator access.`,
  };
}
