import type { JsyOutcomeLabels, JsyReviewLabels } from "@24vlh/jsy-angular";
import type { JsyOutcomeItem, JsyReviewSnapshot } from "@24vlh/jsy-angular/operations";
import {
  type Attempt,
  canRetry,
  conflict,
  type Disk,
  disk,
  prior,
  type Row,
  type Session,
} from "./recovery";

export const reviewLabels: Partial<JsyReviewLabels> = {
  open: "Review connection",
  title: "Review connection",
  confirm: "Connect read-only",
  current: "Device and volume",
  proposed: "Action",
};
export const retryLabels: Partial<JsyReviewLabels> = {
  ...reviewLabels,
  open: "Review retry",
  title: "Review retry",
  confirm: "Retry connection",
};
export const outcomeLabels: Partial<JsyOutcomeLabels> = {
  inspect: "Check receipt",
  select: "Select for retry",
};

export function description(state: Session, d: Disk) {
  if (conflict(state, d)) return "Identity conflict";
  const result = prior(state, d.device)?.rows.find((r) => r.request.device === d.device)?.result;
  switch (result) {
    case "pending":
      return "Waiting";
    case "busy":
      return state.released ? "Review in History" : "Refused";
    case "unknown":
      return "Unconfirmed";
    case "connected":
    case "reconciled":
      return "Connected";
    default:
      return "Ready";
  }
}

export function review(
  state: Session,
  selected: Disk[],
  hidden: string[],
  parent?: string,
): Omit<JsyReviewSnapshot, "reviewId"> {
  const blockers = selected.map((d) => conflict(state, d)).filter(Boolean);
  return {
    actor: "Simulated connector",
    revision: `Revision ${state.revision}`,
    target: parent ? `Retry of ${parent}` : "Read-only connection",
    scope: `${selected.length} ${selected.length === 1 ? "disk" : "disks"}`,
    changes: selected.map((d) => ({
      label: d.name + (hidden.includes(d.device) ? " · Hidden by filter" : ""),
      current: `${d.device} · ${d.volume}`,
      proposed: parent ? "Retry read-only" : "Connect read-only",
    })),
    consequences: [
      parent
        ? "Only the selected disk gets a new request."
        : "Each listed disk will receive one simulated request.",
      "You can close the window and return to History to check the replies.",
    ],
    blockers,
    allowed: selected.length > 0,
  };
}

export function outcome(
  state: Session,
  attempt: Attempt,
  row: Row,
  interrupted = false,
): JsyOutcomeItem {
  const { request, result } = row;
  const d = disk(request.device);
  const base = {
    id: d.device,
    stageId: request.id,
    label: d.name,
    evidence: `${request.id} · ${d.device} · ${d.volume} · Read-only${row.rejected ? " · Unrelated receipt rejected." : ""}`,
  };
  if (!state.run) return { ...base, status: "Archived", detail: `Previous result · ${result}` };
  switch (result) {
    case "connected":
      return {
        ...base,
        status: "Connected",
        tone: "positive",
        detail: "Read-only connection confirmed.",
      };
    case "reconciled":
      return {
        ...base,
        status: "Connected",
        tone: "positive",
        detail: "Receipt matched the original request. No second request sent.",
      };
    case "pending":
      if (interrupted)
        return {
          ...base,
          status: "Awaiting confirmation",
          tone: "warning",
          detail: "Request saved.",
        };
      return {
        ...base,
        status: "Waiting",
        detail: "Request saved.",
        progress: { max: 1, label: "Waiting for a reply" },
      };
    case "unknown": {
      const issue = conflict(state, d);
      return {
        ...base,
        status: "Unconfirmed",
        tone: "warning",
        action: issue ? undefined : "inspect",
        detail:
          issue ||
          (row.rejected && state.unrelated
            ? "Receipt rejected. In Simulation controls, clear “Return an unrelated receipt”."
            : "No reply. The receipt says whether the disk was connected."),
      };
    }
    case "busy": {
      const retry = canRetry(state, attempt, row);
      const later = prior(state, d.device);
      const detail =
        later !== attempt
          ? `Disk was busy. See ${later?.id} for the retry.`
          : !state.released
            ? "Disk is busy. Release Beacon before retrying."
            : retry
              ? "Disk released. Select it to review a retry."
              : "Disk released. First check the receipts of the other disks and solve any identity conflict.";
      return {
        ...base,
        status: "Refused",
        tone: "negative",
        detail,
        action: retry ? "retry" : undefined,
      };
    }
  }
}
