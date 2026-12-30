import { JsyNotify } from "@24vlh/jsy-angular";
import { DestroyRef, Injectable, inject, signal } from "@angular/core";
import { exchange, type Problem } from "./connector";
import { type Change, initial, type Session } from "./recovery";
import { openHistory, transact } from "./store";

type Recovery =
  | { kind: "deliver"; attempt: string }
  | { kind: "check"; attempt: string; request: string }
  | { kind: "release" };
type Action = Exclude<Change, { kind: "deliver" | "check" }> | Recovery;
const messages: Record<Problem, string> = {
  interrupted:
    "The connector stopped before replying. Check its saved requests or reopen this window.",
  missing:
    "The connector has no matching record. Restore the original connector history and check again.",
  conflict:
    "The connector record differs from this attempt. Verify the original history before checking again.",
  unavailable: "The connector did not respond. Restore the local service and check again.",
};

@Injectable()
export class PilotSession {
  readonly state = signal(initial());
  readonly ready = signal(false);
  readonly failed = signal(false);
  readonly saving = signal(false);
  readonly interrupt = signal(false);
  readonly problem = signal<{ message: string; action: Recovery; revision: number } | null>(null);
  private db?: IDBDatabase;
  private channel?: BroadcastChannel;
  private readonly destroy = inject(DestroyRef);
  private readonly notify = inject(JsyNotify);
  private timer?: number;
  private change: Promise<void> = Promise.resolve();

  constructor() {
    const refresh = () => void this.refresh();
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    this.destroy.onDestroy(() => {
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      clearTimeout(this.timer);
      this.db?.close();
      this.channel?.close();
    });
  }

  async load() {
    try {
      this.db = await openHistory();
      this.db.onversionchange = () => {
        this.db?.close();
        this.failed.set(true);
      };
      if (typeof BroadcastChannel !== "undefined") {
        this.channel = new BroadcastChannel("disk-recovery-pilot");
        this.channel.onmessage = () => void this.refresh();
      }
      const { state } = await transact(this.db);
      this.accept(state);
      this.ready.set(true);
      return state.attempts.length > 0;
    } catch {
      this.failed.set(true);
      return false;
    }
  }

  private accept(state: Session) {
    this.state.set(state);
    this.problem.set(null);
    this.schedule();
  }

  private schedule() {
    clearTimeout(this.timer);
    if (this.saving() || this.failed() || this.destroy.destroyed || this.problem()) return;
    const state = this.state();
    const pending = state.attempts.find((a) => a.rows.some((row) => row.result === "pending"));
    if (state.run && pending) {
      // A reopened window only asks for evidence. It never submits the saved plan.
      const delay = Math.max(0, Math.min(4500, pending.time + 4500 - Date.now()));
      this.timer = window.setTimeout(
        () => void this.save({ kind: "deliver", attempt: pending.id }, state.revision),
        delay,
      );
    }
  }

  private async refresh() {
    if (!this.db || !this.ready() || this.failed()) return;
    try {
      const { state } = await transact(this.db);
      if (state.revision > this.state().revision) {
        this.accept(state);
        this.elsewhere();
      }
    } catch {
      this.failed.set(true);
    }
  }

  private elsewhere() {
    this.notify.show({
      id: "elsewhere",
      title: "Another window changed the history",
      message: "Check the latest results before you continue.",
      tone: "warning",
    });
  }

  private blocked(status: Problem, action: Recovery, revision: number) {
    if (this.state().revision !== revision) return;
    clearTimeout(this.timer);
    this.problem.set({ message: messages[status], action, revision });
  }

  private async collect(state: Session, action: Recovery): Promise<Change | undefined> {
    const attempt =
      action.kind === "release"
        ? state.attempts.find((a) => a.rows.some((row) => row.result === "busy"))
        : state.attempts.find((a) => a.id === action.attempt);
    if (!attempt) return;
    const kind =
      action.kind === "release"
        ? "release"
        : action.kind === "deliver"
          ? "read"
          : state.unrelated
            ? "unrelated"
            : "lookup";
    const reply = await exchange(state, attempt, kind);
    if (reply.status !== "ok") {
      this.blocked(reply.status, action, state.revision);
      return;
    }
    return action.kind === "release" ? action : { ...action, receipts: reply.receipts };
  }

  /** Comes back as soon as no change is being saved. */
  async idle() {
    while (this.saving()) await this.change;
  }

  async save(action: Action, revision = this.state().revision) {
    const current = this.state();
    if (
      !this.db ||
      this.failed() ||
      !this.ready() ||
      this.saving() ||
      revision !== current.revision ||
      (!current.run && action.kind !== "reset")
    )
      return false;
    let done = () => {};
    this.change = new Promise((resolve) => {
      done = resolve;
    });
    this.saving.set(true);
    try {
      const change =
        action.kind === "deliver" || action.kind === "check" || action.kind === "release"
          ? await this.collect(current, action)
          : action;
      if (!change) return false;
      const { state, stale } = await transact(this.db, { change, revision });
      if (state.revision < this.state().revision) return false;
      this.accept(state);
      if (stale) {
        this.elsewhere();
        return false;
      }
      this.channel?.postMessage(state.revision);
      if (change.kind === "reset") this.interrupt.set(false);
      if (change.kind === "submit") {
        const attempt = state.attempts[state.attempts.length - 1];
        const kind = this.interrupt() ? "interrupt" : "submit";
        this.interrupt.set(false);
        const reply = await exchange(state, attempt, kind);
        if (reply.status !== "ok")
          this.blocked(reply.status, { kind: "deliver", attempt: attempt.id }, state.revision);
      }
      return true;
    } catch {
      this.failed.set(true);
      return false;
    } finally {
      this.saving.set(false);
      this.schedule();
      done();
    }
  }
}
