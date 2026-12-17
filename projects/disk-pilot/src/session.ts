import { DestroyRef, Injectable, inject, signal } from "@angular/core";
import { type Change, initial, type Session } from "./recovery";
import { openHistory, transact } from "./store";

@Injectable()
export class PilotSession {
  readonly state = signal(initial());
  readonly ready = signal(false);
  readonly failed = signal(false);
  readonly saving = signal(false);
  readonly notice = signal("");
  private db?: IDBDatabase;
  private channel?: BroadcastChannel;
  private readonly destroy = inject(DestroyRef);
  private timer?: number;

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
    clearTimeout(this.timer);
    const pending = state.attempts.find((a) => a.rows.some((row) => row.result === "pending"));
    if (pending) {
      // A reopened window collects saved replies. It cannot issue a connection.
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
        this.notice.set(
          "History changed in another window. Check the latest results before continuing.",
        );
      }
    } catch {
      this.failed.set(true);
    }
  }

  async save(change: Change, revision = this.state().revision) {
    if (
      !this.db ||
      this.failed() ||
      !this.ready() ||
      this.saving() ||
      revision !== this.state().revision
    )
      return false;
    this.saving.set(true);
    try {
      const { state, stale } = await transact(this.db, { change, revision });
      if (state.revision >= this.state().revision) this.accept(state);
      this.notice.set(
        stale ? "Another window changed the simulation. Review the current state." : "",
      );
      if (!stale) this.channel?.postMessage(state.revision);
      return !stale;
    } catch {
      this.failed.set(true);
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
