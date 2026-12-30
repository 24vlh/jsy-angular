import { execute, openLedger } from "./ledger.mjs";

// A short-lived connector owns the database. The web host never opens it.
process.once("message", (input) => {
  const db = openLedger(process.argv[2]);
  const reply = execute(db, input);
  if (input.kind === "interrupt" && reply.status === "accepted" && !reply.replayed) {
    // End the process after the durable commit, before any acknowledgement.
    process.exit(75);
  }
  db.close();
  process.send(reply, () => process.disconnect());
});
