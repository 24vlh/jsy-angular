// Display references identify the two simulated clients. They grant no access.
export const clients = {
  desk: { name: "Studio laptop", app: "Desktop app", reference: "S-21" },
  field: { name: "Field tablet", app: "Web browser", reference: "S-34" },
};
export type Client = keyof typeof clients;
export const targets = Object.keys(clients) as Client[];
export const responses = {
  accepted: "Reply received",
  lost: "Lost reply · request applied",
  unchanged: "Lost reply · still active",
  expired: "Session ends during review",
};
export type Response = keyof typeof responses;
type Status = "active" | "expired" | "revoked";
interface Pending {
  target: Client;
  requestedAt: number;
  receipt: "received" | "unknown" | "expired";
  version: number;
}
export interface Inventory {
  subject: "Operator/GW-07";
  version: number;
  observedAt: number;
  states: Record<Client, Status>;
}
export interface Sessions {
  // The simulator changes its own record. Only readSessions updates the operator’s view.
  provider: Record<Client, Status>;
  observed: Inventory;
  pending: Pending | null;
}
export const inventoryLifetime = 90_000;
export function initialSessions(now: number): Sessions {
  const states: Record<Client, Status> = { desk: "active", field: "active" };
  return {
    provider: { ...states },
    observed: { subject: "Operator/GW-07", version: 1, observedAt: now, states },
    pending: null,
  };
}

export function revoke(
  sessions: Sessions,
  target: Client,
  version: number,
  reply: Response,
  now: number,
): Sessions {
  const { provider, observed, pending } = sessions;
  if (
    pending ||
    version !== observed.version ||
    !Object.hasOwn(clients, target) ||
    !Object.hasOwn(responses, reply) ||
    observed.states[target] !== "active" ||
    now < observed.observedAt ||
    now >= observed.observedAt + inventoryLifetime
  )
    return sessions;
  const ended = provider[target] !== "active" || reply === "expired";
  const updated = { ...provider };
  if (provider[target] === "active") {
    if (ended) updated[target] = "expired";
    else if (reply !== "unchanged") updated[target] = "revoked";
  }
  return {
    ...sessions,
    provider: updated,
    pending: {
      target,
      version,
      requestedAt: now,
      receipt: ended ? "expired" : reply === "accepted" ? "received" : "unknown",
    },
  };
}

export function readSessions(sessions: Sessions, now: number): Inventory {
  return {
    subject: "Operator/GW-07",
    version: sessions.observed.version + 1,
    observedAt: now,
    states: { ...sessions.provider },
  };
}

function validStates(states: Inventory["states"]) {
  return (
    states &&
    Object.keys(states).length === targets.length &&
    targets.every((key) => ["active", "expired", "revoked"].includes(states[key]))
  );
}
export function reconcile(sessions: Sessions, report: Inventory, now: number): Sessions {
  const { observed } = sessions;
  if (
    report.subject !== observed.subject ||
    !Number.isSafeInteger(report.version) ||
    report.version <= observed.version ||
    !Number.isSafeInteger(report.observedAt) ||
    report.observedAt <= (sessions.pending?.requestedAt ?? observed.observedAt) ||
    report.observedAt > now ||
    now - report.observedAt >= inventoryLifetime ||
    !validStates(report.states)
  )
    return sessions;
  return { ...sessions, observed: report, pending: null };
}

export function restoreSessions(sessions: Sessions, now: number): Sessions {
  const { observed, provider, pending } = sessions;
  if (
    observed.subject !== "Operator/GW-07" ||
    !Number.isSafeInteger(observed.version) ||
    observed.version < 1 ||
    !Number.isSafeInteger(observed.observedAt) ||
    observed.observedAt < 1 ||
    observed.observedAt > now ||
    !validStates(observed.states) ||
    !validStates(provider) ||
    (pending !== null &&
      (!Object.hasOwn(clients, pending.target) ||
        pending.version !== observed.version ||
        !Number.isSafeInteger(pending.requestedAt) ||
        pending.requestedAt < observed.observedAt ||
        pending.requestedAt > now ||
        observed.states[pending.target] !== "active" ||
        !["received", "expired", "unknown"].includes(pending.receipt)))
  )
    throw new Error("Unrecognised session list.");
  return { observed, provider, pending };
}
