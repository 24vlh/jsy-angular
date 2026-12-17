import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { dispatch, serve } from "../projects/disk-pilot/connector/host.mjs";
import { execute, openLedger } from "../projects/disk-pilot/connector/ledger.mjs";
import { disks } from "../projects/disk-pilot/src/recovery.ts";

const [atlas, beacon, cinder, delta] = disks;
function plan(items = [atlas, beacon, cinder]) {
  return {
    run: crypto.randomUUID(),
    kind: "submit",
    attempt: "Attempt 1",
    parent: null,
    requests: items.map(({ device, volume }) => ({
      id: `R1-${device}`,
      device,
      volume,
      operation: "connect-read-only",
    })),
  };
}

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "disk-pilot-"));
  const file = join(root, "connector.sqlite");
  t.after(() => rm(root, { recursive: true, force: true }));
  return { root, file };
}

function rows(db, table) {
  const query =
    table === "operations"
      ? "SELECT * FROM operations ORDER BY rowid"
      : "SELECT * FROM connections ORDER BY rowid";
  return db.prepare(query).all();
}

test("independent processes settle concurrent replays once and preserve committed effects on exit", async (t) => {
  const { file } = await fixture(t);
  const command = plan();
  assert.equal((await dispatch(file, { ...command, kind: "interrupt" })).status, "interrupted");
  const responses = await Promise.all([dispatch(file, command), dispatch(file, command)]);
  assert.deepEqual(responses, [
    { status: "accepted", replayed: true },
    { status: "accepted", replayed: true },
  ]);
  const racing = plan([delta]);
  const pair = await Promise.all([dispatch(file, racing), dispatch(file, racing)]);
  assert.deepEqual(pair.map((r) => r.replayed).sort(), [false, true]);
  const db = openLedger(file);
  try {
    assert.equal(rows(db, "operations").length, 4);
    assert.deepEqual(
      rows(db, "connections").map((r) => r.device),
      [atlas.device, cinder.device, delta.device],
    );
    assert.equal(
      execute(db, { ...command, kind: "read", run: crypto.randomUUID() }).status,
      "missing",
    );
    assert.equal(execute(db, { ...command, requests: plan([delta]).requests }).status, "conflict");
    assert.equal(execute(db, { ...command, attempt: "Attempt 2" }).status, "conflict");
    assert.equal(rows(db, "operations").length, 4);
  } finally {
    db.close();
  }
});

test("roll back an earlier connection if a later record fails and recover the same intent", async (t) => {
  const { file } = await fixture(t);
  const db = openLedger(file);
  try {
    const command = plan();
    db.exec(
      "CREATE TRIGGER stop_second BEFORE INSERT ON operations WHEN NEW.device='NV-205' BEGIN SELECT RAISE(ABORT,'second record'); END",
    );
    assert.throws(() => execute(db, command), /second record/);
    assert.deepEqual(rows(db, "connections"), []);
    assert.deepEqual(rows(db, "operations"), []);
    db.exec("DROP TRIGGER stop_second");
    assert.equal(execute(db, command).status, "accepted");
    assert.equal(rows(db, "connections").length, 2);
    assert.equal(rows(db, "operations").length, 3);
  } finally {
    db.close();
  }
});

test("the connector requires a released refusal, verified missing receipt and fresh request ID", async (t) => {
  const { file } = await fixture(t);
  const db = openLedger(file);
  try {
    const input = plan();
    const retry = {
      ...input,
      parent: input.attempt,
      attempt: "Attempt 2",
      requests: [{ ...input.requests[1], id: "R3-NV-205" }],
    };
    assert.equal(execute(db, input).status, "accepted");
    assert.equal(execute(db, retry).status, "conflict");
    assert.equal(execute(db, { ...input, kind: "release" }).status, "released");
    assert.equal(execute(db, { ...input, kind: "unrelated" }).receipts[2].id, "R0-NV-999");
    assert.equal(execute(db, retry).status, "conflict");
    assert.equal(execute(db, { ...input, kind: "lookup" }).receipts[2].id, input.requests[2].id);
    for (const requests of [
      [input.requests[1]],
      [{ ...input.requests[0], id: "R2-NV-104" }],
      plan([delta]).requests,
    ]) {
      assert.equal(execute(db, { ...retry, requests }).status, "conflict");
    }
    assert.equal(execute(db, retry).status, "accepted");
    assert.equal(execute(db, retry).replayed, true);
    assert.equal(
      execute(db, {
        ...retry,
        attempt: "Attempt 3",
        requests: [{ ...retry.requests[0], id: "R4-NV-205" }],
      }).status,
      "conflict",
    );
    assert.equal(rows(db, "connections").length, 3);
  } finally {
    db.close();
  }
});

test("local host restricts origin, operations and files", async (t) => {
  const { root, file } = await fixture(t);
  await writeFile(join(root, "index.html"), "test");
  const server = await serve({ output: root, database: file });
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    const post = async (input, source = origin) =>
      fetch(`${origin}/connector`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: source },
        body: JSON.stringify(input),
      });
    const command = plan([atlas]);
    assert.equal((await post(command, "https://unrelated.invalid")).status, 403);
    for (const invalid of [
      { ...command, extra: true },
      { ...command, kind: "write" },
      { ...command, run: "" },
      { ...command, requests: [...command.requests, ...command.requests] },
      ...[
        { volume: beacon.volume },
        { device: "NV-999" },
        { operation: "write" },
        { result: "connected" },
      ].map((override) => ({ ...command, requests: [{ ...command.requests[0], ...override }] })),
    ]) {
      assert.equal((await post(invalid)).status, 400);
    }
    assert.equal((await post({ text: "a".repeat(3000) })).status, 413);
    assert.equal((await post(command)).status, 200);
    assert.equal((await fetch(`${origin}/connector.sqlite`)).status, 404);
    assert.equal((await fetch(`${origin}/connector`)).status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
