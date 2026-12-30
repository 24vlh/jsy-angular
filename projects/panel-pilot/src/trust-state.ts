import type { Report } from "./panel";

/** 90 days, as a certificate usually has. */
const LIFE = 90 * 86_400_000;

export const scopes = ["local", "outside"] as const;
export type Scope = (typeof scopes)[number];
export const sources = { local: "Local browser", outside: "External observer" } as const;
export const checkLifetime = 60_000;
export const certificates = {
  renewed: "Renewed certificate",
  expired: "Expired certificate",
  missing: "No trust information",
  partial: "No outside address",
};
export const results = {
  confirmed: "Successful sign-in",
  unavailable: "No observation",
  denied: "Sign-in failed",
  mismatch: "Different certificate",
  wrong: "Different gateway",
};
type Outcome = keyof typeof results;
type Scenario = keyof typeof certificates;
interface Context {
  device: string;
  boot: number;
}
interface Certificate extends Context {
  serial: number;
  issuedAt: number;
  expiresAt: number;
  destinations: Partial<Record<Scope, string>>;
}
interface Observation extends Context {
  scope: Scope;
  source: string;
  observedAt: number;
  serial: number;
  address: string;
  result: Outcome;
}
export interface Trust {
  revision: number;
  certificate: Certificate | null;
  observations: Partial<Record<Scope, Observation>>;
  fallback: (Context & { at: number; available: boolean }) | null;
}

// Synthetic report data. The view never derives a destination from the gateway name.
const permitted = { local: "dock.example", outside: "passage.example" };

export function reportCertificate(
  previous: Trust | null,
  gateway: Report,
  scenario: Scenario,
  now: number,
): Trust {
  const revision = (previous?.revision ?? 16) + 1;
  const certificate =
    scenario === "missing"
      ? null
      : {
          device: gateway.device,
          boot: gateway.boot,
          serial: revision,
          issuedAt: scenario === "expired" ? now - LIFE : now,
          expiresAt: scenario === "expired" ? now : now + LIFE,
          destinations:
            scenario === "partial"
              ? { local: "dock.example" }
              : { local: "dock.example", outside: "passage.example" },
        };
  return { certificate, revision, observations: {}, fallback: previous?.fallback ?? null };
}

function sameGateway(source: Context, gateway: Report) {
  return source.device === gateway.device && source.boot === gateway.boot;
}

export function certificateStatus(certificate: Certificate | null, gateway: Report, now: number) {
  if (!certificate) return "Unknown";
  if (!sameGateway(certificate, gateway)) return "Different gateway or boot";
  if (
    !Number.isSafeInteger(certificate.serial) ||
    certificate.serial < 1 ||
    !Number.isSafeInteger(certificate.issuedAt) ||
    !Number.isSafeInteger(certificate.expiresAt) ||
    certificate.issuedAt > now ||
    certificate.expiresAt <= certificate.issuedAt
  )
    return "Invalid";
  return now >= certificate.expiresAt ? "Expired" : "In date";
}

export function sampleSignIn(
  state: Trust,
  gateway: Report,
  scope: Scope,
  result: Outcome,
  now: number,
): Observation {
  const cert = state.certificate;
  return {
    device: result === "wrong" ? "GW-08" : gateway.device,
    boot: gateway.boot,
    scope,
    source: sources[scope],
    observedAt: now,
    serial: (cert?.serial ?? 0) - (result === "mismatch" ? 1 : 0),
    address: cert?.destinations?.[scope] ?? "",
    result,
  };
}

function fresh(when: number, now: number) {
  return Number.isSafeInteger(when) && when <= now && now - when < checkLifetime;
}

function route(state: Trust, gateway: Report, scope: Scope, now: number, gatewayReady: boolean) {
  const cert = state.certificate;
  const observation = state.observations[scope];
  if (!gatewayReady) return "Refresh gateway";
  if (!cert || certificateStatus(cert, gateway, now) !== "In date") return "Check certificate";
  const address = cert.destinations?.[scope];
  if (!address) return "No address reported";
  if (address !== permitted[scope]) return "Invalid address";
  if (!observation) return "Sign-in needed";
  if (!sameGateway(observation, gateway)) return "Wrong gateway";
  if (observation.scope !== scope || observation.source !== sources[scope]) return "Wrong source";
  if (observation.serial !== cert.serial || observation.observedAt < cert.issuedAt)
    return "Certificate changed";
  if (observation.address !== address) return "Address changed";
  if (!fresh(observation.observedAt, now)) return "Check expired";
  if (observation.result === "unavailable") return "No observation";
  if (observation.result !== "confirmed") return "Sign-in failed";
  return "Verified";
}

export function assess(state: Trust, gateway: Report, now: number, gatewayLifetime: number) {
  const connected =
    gateway.access === "ready" &&
    gateway.observedAt <= now &&
    now - gateway.observedAt < gatewayLifetime;
  const trust = certificateStatus(state.certificate, gateway, now);
  const routes = scopes.map((scope) => {
    const reason = route(state, gateway, scope, now, connected);
    const verified = reason === "Verified";
    const address = state.certificate?.destinations?.[scope];
    return {
      scope,
      reason,
      verified,
      address: verified ? address : null,
      allowed: connected && trust === "In date" && address === permitted[scope],
      at: state.observations[scope]?.observedAt,
    };
  });
  const fallback = state.fallback;
  const recovery = !connected
    ? "Refresh gateway"
    : !fallback
      ? "Check needed"
      : !sameGateway(fallback, gateway) || !fresh(fallback.at, now)
        ? "Check expired"
        : fallback.available === true
          ? "Confirmed"
          : "Unavailable";
  const count = routes.filter((item) => item.verified).length + Number(recovery === "Confirmed");
  return { routes, trust, connected, recovery, count, ready: count === 3 };
}
