import { DatabaseSync } from "node:sqlite";
import { disk } from "../src/recovery.ts";

export function openLedger(path) {
  const db = new DatabaseSync(path, { timeout: 4000 });
  db.exec("PRAGMA foreign_keys = ON; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 4000;");
  const version = db.prepare("PRAGMA user_version").get().user_version;
  if (version === 0)
    db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS operations (
        run TEXT NOT NULL,
        id TEXT NOT NULL,
        attempt TEXT NOT NULL,
        parent TEXT,
        device TEXT NOT NULL,
        volume TEXT NOT NULL,
        operation TEXT NOT NULL CHECK(operation='connect-read-only'),
        result TEXT NOT NULL CHECK(result IN ('connected','busy')),
        released INTEGER NOT NULL DEFAULT 0,
        checked INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY(run,id),
        UNIQUE(run,device,result)
      ) STRICT;
      CREATE TABLE IF NOT EXISTS connections (
        run TEXT NOT NULL,
        device TEXT NOT NULL,
        request TEXT NOT NULL,
        PRIMARY KEY(run,device),
        FOREIGN KEY(run,request) REFERENCES operations(run,id)
      ) STRICT;
      PRAGMA user_version = 1;
      COMMIT;`);
  else if (version !== 1) throw new Error("Unsupported connector history");
  return db;
}

class Conflict extends Error {}
function exact(record, fields) {
  return (
    record &&
    typeof record === "object" &&
    !Array.isArray(record) &&
    Object.keys(record).length === fields.length &&
    fields.every((field) => Object.hasOwn(record, field))
  );
}

function valid(input) {
  if (
    !exact(input, ["kind", "run", "attempt", "parent", "requests"]) ||
    !["submit", "interrupt", "read", "lookup", "unrelated", "release"].includes(input.kind) ||
    typeof input.run !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(input.run) ||
    !isAttempt(input.attempt) ||
    !(input.parent === null || isAttempt(input.parent)) ||
    !Array.isArray(input.requests) ||
    !input.requests.length ||
    input.requests.length > 4
  )
    return false;
  const seen = new Set();
  for (const item of input.requests) {
    if (
      !exact(item, ["device", "volume", "operation", "id"]) ||
      typeof item.id !== "string" ||
      !/^R[1-9][0-9]{0,15}-NV-[0-9]{3}$/.test(item.id) ||
      typeof item.device !== "string" ||
      !item.id.endsWith(`-${item.device}`) ||
      item.operation !== "connect-read-only" ||
      seen.has(item.device)
    )
      return false;
    try {
      if (disk(item.device).volume !== item.volume) return false;
    } catch {
      return false;
    }
    seen.add(item.device);
  }
  return true;
}

function isAttempt(id) {
  return typeof id === "string" && /^Attempt [1-5]$/.test(id);
}

function entries(db, run, attempt) {
  return db
    .prepare("SELECT * FROM operations WHERE run=? AND attempt=? ORDER BY rowid")
    .all(run, attempt);
}

function accept(db, { run, attempt, parent, requests }) {
  if (parent) {
    const source = entries(db, run, parent);
    if (
      requests.length !== 1 ||
      !source.some((r) => r.device === requests[0].device && r.result === "busy" && r.released) ||
      source.some((r) => r.device === "NV-306" && !r.checked)
    )
      throw new Conflict();
  }
  for (const { id, device, volume, operation } of requests) {
    if (
      db
        .prepare(
          "SELECT 1 FROM operations WHERE run=? AND (id=? OR (device=? AND (result='connected' OR ? IS NULL)))",
        )
        .get(run, id, device, parent)
    )
      throw new Conflict();
    const result = device === "NV-205" && !parent ? "busy" : "connected";
    db.prepare(`INSERT INTO operations (run,id,attempt,parent,device,volume,operation,result)
      VALUES (?,?,?,?,?,?,?,?)`).run(run, id, attempt, parent, device, volume, operation, result);
    // This row is the entire simulated effect. It commits with its receipt.
    if (result === "connected")
      db.prepare("INSERT INTO connections VALUES (?,?,?)").run(run, device, id);
  }
}

function perform(db, input) {
  const { kind, run, attempt, parent, requests } = input;
  const rows = entries(db, run, attempt);
  if (
    rows.length &&
    (rows.length !== requests.length ||
      rows.some((row, index) => {
        const item = requests[index];
        return (
          row.parent !== parent ||
          row.id !== item.id ||
          row.operation !== item.operation ||
          row.device !== item.device ||
          row.volume !== item.volume
        );
      }))
  )
    throw new Conflict();
  if (kind === "submit" || kind === "interrupt") {
    if (!rows.length) accept(db, input);
    return { status: "accepted", replayed: !!rows.length };
  }
  if (!rows.length) return { status: "missing" };
  if (kind === "release") {
    if (!rows.some((r) => r.result === "busy")) throw new Conflict();
    db.prepare("UPDATE operations SET released=1 WHERE run=? AND attempt=? AND result='busy'").run(
      run,
      attempt,
    );
    return { status: "released" };
  }
  if (kind === "lookup")
    db.prepare("UPDATE operations SET checked=1 WHERE run=? AND attempt=? AND device='NV-306'").run(
      run,
      attempt,
    );
  const receipts = rows
    .filter((row) => kind !== "read" || row.device !== "NV-306")
    .map(({ id, device, volume, operation, result }) => ({
      id: kind === "unrelated" ? "R0-NV-999" : id,
      device,
      volume,
      operation,
      result,
    }));
  return { status: "recorded", run, attempt, receipts };
}

export function execute(db, input) {
  if (!valid(input)) return { status: "invalid" };
  db.exec("BEGIN IMMEDIATE");
  try {
    const reply = perform(db, input);
    db.exec("COMMIT");
    return reply;
  } catch (error) {
    db.exec("ROLLBACK");
    if (error instanceof Conflict) return { status: "conflict" };
    throw error;
  }
}
