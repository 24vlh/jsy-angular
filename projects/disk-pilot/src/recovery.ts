export const disks = [
  { name: "Atlas", device: "NV-104", volume: "VOL-81A4", format: "NTFS", capacity: 512, used: 320 },
  { name: "Beacon", device: "NV-205", volume: "VOL-52B5", format: "ext4", capacity: 256, used: 88 },
  {
    name: "Cinder",
    device: "NV-306",
    volume: "VOL-93C6",
    format: "exFAT",
    capacity: 128,
    used: 96,
  },
  { name: "Delta", device: "NV-407", volume: "VOL-14D7", format: "NTFS", capacity: 64, used: 12 },
] as const;
export type Disk = (typeof disks)[number];
export type Inventory = "original" | "duplicate" | "replacement";
export type Identity = Pick<Disk, "device" | "volume">;

export interface Request extends Identity {
  readonly id: string;
  readonly operation: "connect-read-only";
}
export interface Receipt extends Request {
  readonly result: "busy" | "connected";
}
export type Result = "pending" | "connected" | "busy" | "unknown" | "reconciled";
export interface Row {
  readonly request: Request;
  result: Result;
  rejected: boolean;
}
export interface Attempt {
  readonly id: string;
  readonly parent?: string;
  readonly time: number;
  readonly rows: Row[];
}
export interface Session {
  run?: string;
  revision: number;
  inventory: Inventory;
  unrelated: boolean;
  released: boolean;
  attempts: Attempt[];
  receipts: Receipt[];
}

export function initial(revision = 0): Session {
  return {
    run: crypto.randomUUID(),
    revision,
    inventory: "original",
    unrelated: false,
    released: false,
    attempts: [],
    receipts: [],
  };
}

export function disk(device: string): Disk {
  const match = disks.find((d) => d.device === device);
  if (!match) throw new Error("Unrecognised device");
  return match;
}

// Scan the simulated inventory independently of the expected identities saved
// in the plan. A volume identifier can survive cloning or device replacement.
export function observed(state: Session, volume: string) {
  const devices: string[] = disks.filter((d) => d.volume === volume).map((d) => d.device);
  if (volume === disks[2].volume && state.inventory !== "original") {
    if (state.inventory === "replacement") devices.pop();
    devices.push("NV-906");
  }
  return devices;
}

export function conflict(state: Session, expected: Identity) {
  const original = disk(expected.device);
  if (original.volume !== expected.volume) return "The recorded volume has changed.";
  const devices = observed(state, expected.volume);
  if (devices.length > 1)
    return `${devices.join(" and ")} both report ${expected.volume}. Remove the duplicate in Simulation controls.`;
  if (devices[0] !== expected.device)
    return `${expected.volume} now belongs to ${devices[0]}. Restore ${expected.device} in Simulation controls.`;
  return "";
}

export function matches(request: Request, receipt: Receipt) {
  return (
    !!receipt &&
    Object.keys(receipt).length === 5 &&
    request.id === receipt.id &&
    request.operation === receipt.operation &&
    request.device === receipt.device &&
    request.volume === receipt.volume &&
    (receipt.result === "busy" || receipt.result === "connected")
  );
}

export function prior(state: Session, device: string) {
  return [...state.attempts]
    .reverse()
    .find((a) => a.rows.some((row) => row.request.device === device));
}

export function canRetry(state: Session, attempt: Attempt, row: Row) {
  return (
    !!state.run &&
    row.result === "busy" &&
    state.released &&
    prior(state, row.request.device) === attempt &&
    attempt.rows.includes(row) &&
    attempt.rows.every(
      (other) =>
        other.result !== "pending" && other.result !== "unknown" && !conflict(state, other.request),
    )
  );
}

export type Change =
  | { kind: "inventory"; value: Inventory }
  | { kind: "receipt"; unrelated: boolean }
  | { kind: "release" }
  | { kind: "submit"; time: number; targets: Identity[]; parent?: string }
  | { kind: "deliver"; attempt: string; receipts: Receipt[] }
  | { kind: "check"; attempt: string; request: string; receipts: Receipt[] }
  | { kind: "reset" };

// This local intent must commit before the first network call.
function submit(state: Session, change: Extract<Change, { kind: "submit" }>) {
  const { targets, parent, time } = change;
  const source = state.attempts.find((a) => a.id === parent);
  if (
    !Number.isSafeInteger(time) ||
    time <= 0 ||
    time > 8.64e15 ||
    !Array.isArray(targets) ||
    !targets.length ||
    new Set(targets.map((t) => t.device)).size !== targets.length ||
    (parent !== undefined && !source)
  )
    throw new Error("Invalid plan");
  const id = `Attempt ${state.attempts.length + 1}`;
  const rows = targets.map((target): Row => {
    const d = disk(target.device);
    const before = source?.rows.find((row) => row.request.device === d.device);
    if (
      conflict(state, target) ||
      (source ? !before || !canRetry(state, source, before) : prior(state, d.device))
    ) {
      throw new Error("Ineligible target");
    }
    const request: Request = {
      id: `R${state.revision + 1}-${d.device}`,
      device: d.device,
      volume: d.volume,
      operation: "connect-read-only",
    };
    return { request, result: "pending", rejected: false };
  });
  state.attempts.push({ id, parent, time, rows });
}

function evidence(row: Row, receipts: Receipt[]) {
  const match = receipts.filter((receipt) => matches(row.request, receipt));
  return match.length === 1 ? match[0] : undefined;
}

export function apply(previous: Session, change: Change): Session {
  if (!previous.run && change.kind !== "reset") throw new Error("Archived history");
  const state = structuredClone(previous);
  switch (change.kind) {
    case "inventory":
      if (!["original", "duplicate", "replacement"].includes(change.value))
        throw new Error("Unknown inventory");
      state.inventory = change.value;
      break;
    case "receipt":
      if (typeof change.unrelated !== "boolean") throw new Error("Invalid switch");
      state.unrelated = change.unrelated;
      break;
    case "release":
      if (!state.attempts.some((a) => a.rows.some((row) => row.result === "busy")))
        throw new Error("No refusal");
      state.released = true;
      break;
    case "submit":
      submit(state, change);
      break;
    case "deliver": {
      const attempt = state.attempts.find((a) => a.id === change.attempt);
      if (!attempt?.rows.every((row) => row.result === "pending"))
        throw new Error("Already delivered");
      for (const row of attempt.rows) {
        const receipt = evidence(row, change.receipts);
        if (!receipt || conflict(state, row.request)) row.result = "unknown";
        else {
          state.receipts.push(receipt);
          row.result = receipt.result;
        }
      }
      break;
    }
    case "check": {
      const attempt = state.attempts.find((a) => a.id === change.attempt);
      const row = attempt?.rows.find((r) => r.request.id === change.request);
      if (row?.result !== "unknown" || conflict(state, row.request))
        throw new Error("Check blocked");
      const reply = evidence(row, change.receipts);
      if (!reply) row.rejected = true;
      else {
        state.receipts.push(reply);
        row.result = reply.result === "connected" ? "reconciled" : reply.result;
      }
      break;
    }
    case "reset":
      return initial(previous.revision + 1);
    default:
      throw new Error("Invalid change");
  }
  state.revision++;
  return state;
}

// The store has a small, bounded shape (four devices and one possible retry).
// Reject damaged or incompatible history instead of treating it as an empty run.
export function restore(value: unknown): Session {
  if (value === undefined) return initial();
  const state = value as Session;
  const invalid = () => {
    throw new Error("Unreadable simulation history");
  };
  if (
    !state ||
    (state.run !== undefined &&
      (typeof state.run !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
          state.run,
        ))) ||
    !Number.isSafeInteger(state.revision) ||
    state.revision < 1 ||
    !["original", "duplicate", "replacement"].includes(state.inventory) ||
    typeof state.unrelated !== "boolean" ||
    typeof state.released !== "boolean" ||
    !Array.isArray(state.attempts) ||
    !Array.isArray(state.receipts)
  )
    invalid();
  const latest = new Map<string, { attempt: string; result: Result }>();
  const ids = new Set<string>();
  let confirmed = 0;
  for (const [index, attempt] of state.attempts.entries()) {
    if (
      attempt.id !== `Attempt ${index + 1}` ||
      !Number.isSafeInteger(attempt.time) ||
      attempt.time <= 0 ||
      attempt.time > 8.64e15 ||
      !Array.isArray(attempt.rows) ||
      !attempt.rows.length
    )
      invalid();
    for (const row of attempt.rows) {
      const { request, result } = row;
      const d = disk(request.device);
      const previous = latest.get(d.device);
      const receipt = state.receipts.find((r) => r.id === request.id);
      if (
        !!receipt !== (!state.run || (result !== "pending" && result !== "unknown")) ||
        (receipt && !matches(request, receipt)) ||
        ids.has(request.id) ||
        typeof request.id !== "string" ||
        !request.id ||
        request.operation !== "connect-read-only" ||
        request.volume !== d.volume ||
        typeof row.rejected !== "boolean" ||
        !["pending", "unknown", "busy", "connected", "reconciled"].includes(result) ||
        (result === "pending") !== (attempt.rows[0].result === "pending") ||
        (previous
          ? previous.attempt !== attempt.parent || previous.result !== "busy" || !state.released
          : attempt.parent !== undefined) ||
        (receipt?.result === "busy" && (d !== disks[1] || previous)) ||
        (result === "busy" && receipt?.result !== "busy") ||
        (["connected", "reconciled"].includes(result) && receipt?.result !== "connected")
      )
        invalid();
      if (receipt) confirmed++;
      ids.add(request.id);
      latest.set(d.device, { attempt: attempt.id, result });
    }
  }
  if (
    confirmed !== state.receipts.length ||
    (state.released && !state.receipts.some((r) => r.result === "busy"))
  )
    invalid();
  if (!state.run && !state.attempts.length) return { ...state, run: crypto.randomUUID() };
  return state;
}
