// The pilot persists only simulated outcomes. No challenge or field value belongs here.
export const replies = {
  received: "Reply received",
  lost: "Lost reply · session created",
  absent: "Lost reply · no session",
  mismatch: "Different account",
  limited: "Rate limit",
};
export type Reply = keyof typeof replies;
export type Identity = "operator" | "other" | "none";
export interface Access {
  phase: "out" | "checking" | "active";
  attempts: number;
  failures: number;
  retryAt: number;
  reply: "received" | "lost" | null;
  // Simulated provider state. A receipt alone never opens the workspace.
  identity: Identity;
}

export function startAccess(signedIn: boolean): Access {
  return {
    phase: signedIn ? "active" : "out",
    attempts: 0,
    failures: 0,
    retryAt: 0,
    reply: null,
    identity: signedIn ? "operator" : "none",
  };
}

export function restoreAccess(value: Access): Access {
  const { phase, attempts, failures, retryAt, reply, identity } = value;
  const validPhase =
    (phase === "checking" &&
      attempts > 0 &&
      (reply === "received" || reply === "lost") &&
      ["none", "operator", "other"].includes(identity)) ||
    (phase === "out" && identity === "none" && reply === null) ||
    (phase === "active" && identity === "operator" && reply === null);
  if (
    !validPhase ||
    ![attempts, failures, retryAt].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    failures > 1 ||
    failures > attempts ||
    (phase !== "out" && (failures || retryAt))
  )
    throw new Error("Unrecognised access record.");
  return { phase, attempts, failures, retryAt, reply, identity };
}

export function submitAccess(
  state: Access,
  matches: boolean,
  response: Reply,
  now: number,
): Access {
  if (state.phase !== "out" || now < state.retryAt || !Object.hasOwn(replies, response))
    return state;
  const attempts = state.attempts + 1;
  if (!matches || response === "limited") {
    const limited = response === "limited" || state.failures === 1;
    return { ...state, attempts, failures: limited ? 0 : 1, retryAt: limited ? now + 10000 : 0 };
  }
  return {
    ...startAccess(false),
    phase: "checking",
    attempts,
    reply: response === "lost" || response === "absent" ? "lost" : "received",
    identity: response === "absent" ? "none" : response === "mismatch" ? "other" : "operator",
  };
}

interface SessionStatus {
  gateway: string;
  request: number;
  account: Identity;
}

// Only the status read exposes the simulated provider's account to the decision.
export function readStatus(state: Access): SessionStatus {
  return { gateway: "GW-07", request: state.attempts, account: state.identity };
}

export function checkAccess(state: Access, status: SessionStatus): Access {
  if (state.phase !== "checking" || status.gateway !== "GW-07" || status.request !== state.attempts)
    return state;
  return { ...startAccess(status.account === "operator"), attempts: state.attempts };
}
