import type { Report } from "./panel";

export const roles = ["Directory", "Relay"] as const;
export type Role = (typeof roles)[number];
export const conditions = {
  current: "Current",
  stopped: "Stopped",
  pending: "Pending",
  stale: "Stale",
  drift: "Different revision",
  invalid: "Invalid settings",
};
export type Condition = keyof typeof conditions;
export const roleLifetime = 60_000;
const localHost = "gw-07.example";

export interface Settings {
  label: string;
  directoryPort: number;
  relayPort: number;
  publicHost?: string;
}

export interface Draft {
  label: string;
  directoryPort: string;
  relayPort: string;
  access: "local" | "public";
  publicHost: string;
  credential: "keep" | "short" | "replace";
}

export interface Observation {
  role: Role;
  device: string;
  boot: number;
  revision: number;
  observedAt: number;
  state: "running" | "stopped" | "pending";
  host: string;
  port: number;
}

export interface Profile {
  settings: Settings;
  revision: number;
  changedAt: number;
  verifying: boolean;
  reports: Record<Role, Observation | null>;
}

export const defaults: Settings = { label: "Harbour", directoryPort: 4100, relayPort: 4101 };

export function draftFor(settings: Settings): Draft {
  return {
    label: settings.label,
    directoryPort: String(settings.directoryPort),
    relayPort: String(settings.relayPort),
    access: settings.publicHost ? "public" : "local",
    publicHost: settings.publicHost ?? "",
    credential: "keep",
  };
}

function port(value: string, fallback: number) {
  const text = value.trim();
  if (!text) return fallback;
  return /^[1-9]\d{0,4}$/.test(text) && Number(text) <= 65535 ? Number(text) : 0;
}

// Construct a new allowlisted value. A hidden branch cannot leak into a plan.
export function validate(draft: Draft) {
  const errors: Partial<Record<keyof Draft, string>> = {};
  const directoryPort = port(draft.directoryPort, defaults.directoryPort);
  const relayPort = port(draft.relayPort, defaults.relayPort);
  const label = draft.label.trim();
  const host = draft.publicHost.trim().toLowerCase();
  if (!directoryPort) errors.directoryPort = "Enter a port from 1 to 65535 or leave it blank.";
  if (!relayPort) errors.relayPort = "Enter a port from 1 to 65535 or leave it blank.";
  else if (relayPort === directoryPort) errors.relayPort = "Choose a different port for Relay.";
  if (!/^[a-zA-Z0-9 ._-]{0,40}$/.test(label))
    errors.label = "Use up to 40 letters, digits, spaces, dots, underscores or hyphens.";
  if (
    draft.access === "public" &&
    (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?\.example$/.test(host) || host === localHost)
  )
    errors.publicHost = "Use a distinct example host such as coast.example.";
  if (draft.credential === "short")
    errors.credential = "Use at least eight characters or leave the field blank.";
  const settings: Settings = { label, directoryPort, relayPort };
  if (draft.access === "public") settings.publicHost = host;
  return {
    errors,
    settings,
    valid: !Object.keys(errors).length,
    replace: draft.credential === "replace",
  };
}

function validSettings(value: Settings) {
  if (
    !value ||
    typeof value.label !== "string" ||
    !Number.isInteger(value.relayPort) ||
    !Number.isInteger(value.directoryPort) ||
    ("publicHost" in value && typeof value.publicHost !== "string")
  )
    return false;
  const { settings, valid } = validate(draftFor(value));
  return (
    valid &&
    value.label === settings.label &&
    value.publicHost === settings.publicHost &&
    Object.keys(value).length === Object.keys(settings).length
  );
}

export function endpoint(settings: Settings, role: Role) {
  return {
    host: settings.publicHost ?? localHost,
    port: role === "Directory" ? settings.directoryPort : settings.relayPort,
  };
}

export function sampleRole(
  profile: Profile,
  gateway: Report,
  role: Role,
  condition: Condition,
  now: number,
): Observation {
  const { host, port } = endpoint(profile.settings, role);
  return {
    role,
    device: gateway.device,
    boot: gateway.boot,
    host,
    revision: profile.revision - (condition === "drift" ? 1 : 0),
    observedAt: condition === "stale" ? now - roleLifetime : now,
    state: condition === "stopped" || condition === "pending" ? condition : "running",
    port: condition === "invalid" ? 0 : port,
  };
}

export function initialProfile(gateway: Report): Profile {
  const profile: Profile = {
    settings: { ...defaults },
    revision: 1,
    changedAt: gateway.observedAt,
    verifying: false,
    reports: { Directory: null, Relay: null },
  };
  for (const role of roles)
    profile.reports[role] = sampleRole(profile, gateway, role, "current", gateway.observedAt);
  return profile;
}

export function issue(profile: Profile, gateway: Report, role: Role, now: number) {
  const report = profile.reports[role];
  if (!report) return "Awaiting check";
  if (report.device !== gateway.device || report.role !== role || report.boot !== gateway.boot)
    return "Different source";
  if (
    !Number.isSafeInteger(report.observedAt) ||
    report.observedAt > now ||
    now - report.observedAt >= roleLifetime ||
    report.observedAt < profile.changedAt
  )
    return "Stale";
  if (report.state === "pending") return "Pending";
  if (report.state === "stopped") return "Stopped";
  if (report.revision !== profile.revision) return "Different revision";
  const expected = endpoint(profile.settings, role);
  if (report.state !== "running" || report.host !== expected.host || report.port !== expected.port)
    return "Invalid settings";
  return null;
}

function bothCurrent(profile: Profile, gateway: Report, now: number) {
  return roles.every((role) => !issue(profile, gateway, role, now));
}

export function observeRole(
  profile: Profile,
  gateway: Report,
  role: Role,
  report: Observation,
  now: number,
): Profile {
  const before = profile.reports[role];
  // A delayed healthy reply cannot undo a more recent failure. A stale
  // report still withdraws the output, even when it predates the last check.
  const next = { ...profile, reports: { ...profile.reports, [role]: report } };
  if (before && report.observedAt < before.observedAt && !issue(next, gateway, role, now))
    return profile;
  if (next.verifying && bothCurrent(next, gateway, now)) next.verifying = false;
  return next;
}

export function changeProfile(
  profile: Profile,
  settings: Settings,
  replace: boolean,
  revision: number,
  now: number,
): Profile {
  if (
    profile.verifying ||
    profile.revision !== revision ||
    !validSettings(settings) ||
    now < profile.changedAt ||
    (!replace && !differences(profile.settings, settings).length)
  )
    throw new Error("Review the current profile.");
  return {
    settings,
    revision: revision + 1,
    changedAt: now,
    verifying: true,
    reports: { Directory: null, Relay: null },
  };
}

export function differences(before: Settings, after: Settings) {
  const rows = [
    {
      label: "Directory port",
      current: String(before.directoryPort),
      proposed: String(after.directoryPort),
    },
    { label: "Relay port", current: String(before.relayPort), proposed: String(after.relayPort) },
    {
      label: "Client label",
      current: before.label ? `“${before.label}”` : "No label",
      proposed: after.label ? `“${after.label}”` : "No label",
    },
    {
      label: "Client access",
      current: before.publicHost ? "Public endpoint" : "Local network",
      proposed: after.publicHost ? "Public endpoint" : "Local network",
    },
  ];
  if (after.publicHost)
    rows.push({
      label: "Public host",
      current: before.publicHost ?? "None",
      proposed: after.publicHost,
    });
  return rows.filter((row) => row.current !== row.proposed);
}

export function clientSettings(profile: Profile, gateway: Report, now: number, validUntil: number) {
  if (
    !Number.isSafeInteger(validUntil) ||
    !Number.isSafeInteger(now) ||
    now >= validUntil ||
    gateway.observedAt > now ||
    gateway.access !== "ready" ||
    profile.verifying ||
    !validSettings(profile.settings) ||
    !bothCurrent(profile, gateway, now)
  )
    return null;
  const { label, publicHost } = profile.settings;
  const address = (role: Role) => {
    const { host, port } = endpoint(profile.settings, role);
    return `${host}:${port}`;
  };
  return JSON.stringify(
    {
      ...(label ? { label } : {}),
      access: publicHost ? "public" : "local",
      directory: address("Directory"),
      relay: address("Relay"),
    },
    null,
    2,
  );
}

// Reopening a tab must never upgrade an unchecked or malformed role to current.
export function restoreProfile(profile: Profile, now: number): Profile {
  if (
    !profile ||
    !validSettings(profile.settings) ||
    !Number.isSafeInteger(profile.revision) ||
    profile.revision < 1 ||
    !Number.isSafeInteger(profile.changedAt) ||
    profile.changedAt < 1 ||
    profile.changedAt > now ||
    typeof profile.verifying !== "boolean" ||
    !profile.reports
  )
    throw new Error("Invalid client profile.");
  const reports: Profile["reports"] = { Directory: null, Relay: null };
  for (const role of roles) {
    const value = profile.reports[role];
    if (value === null) continue;
    if (
      !value ||
      value.role !== role ||
      value.device !== "GW-07" ||
      !Number.isSafeInteger(value.boot) ||
      !Number.isSafeInteger(value.revision) ||
      !Number.isSafeInteger(value.observedAt) ||
      value.observedAt > now ||
      !["running", "pending", "stopped"].includes(value.state) ||
      typeof value.host !== "string" ||
      !Number.isInteger(value.port) ||
      Object.keys(value).length !== 8
    )
      throw new Error("Invalid role report.");
    reports[role] = value;
  }
  return {
    settings: profile.settings,
    revision: profile.revision,
    changedAt: profile.changedAt,
    verifying: profile.verifying,
    reports,
  };
}

export interface ProfileChange {
  revision: number;
  sequence: number;
  settings: Settings;
  replace: boolean;
}

export function deadline(profile: Profile, gatewayDeadline: number) {
  return Math.min(
    gatewayDeadline,
    ...roles.map((role) => (profile.reports[role]?.observedAt ?? 0) + roleLifetime),
  );
}

export function approveProfile(
  profile: Profile,
  gateway: Report,
  request: ProfileChange,
  now: number,
  validUntil: number,
) {
  if (
    gateway.sequence !== request.sequence ||
    !clientSettings(profile, gateway, now, validUntil) ||
    !gateway.release.allowed.update ||
    typeof request.replace !== "boolean"
  )
    throw new Error("Refresh the shared profile.");
  return changeProfile(profile, request.settings, request.replace, request.revision, now);
}
