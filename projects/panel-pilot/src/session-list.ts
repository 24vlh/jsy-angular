import { Injectable, signal } from "@angular/core";
import { initialSessions, restoreSessions, type Sessions } from "./session-state";

const key = "session-list-simulation-v1";

// Scope this tab's observations to the signed-in workspace. Navigation can
// surface an outstanding decision without invoking the simulator a second time.
@Injectable()
export class SessionList {
  private readonly saved = signal<Sessions | null>(null);
  readonly value = this.saved.asReadonly();
  readonly broken = signal(false);

  constructor() {
    try {
      const value = sessionStorage.getItem(key);
      if (value !== null) this.saved.set(restoreSessions(JSON.parse(value), Date.now()));
    } catch {
      this.broken.set(true);
    }
  }

  open() {
    if (!this.saved() && !this.broken()) this.save(initialSessions(Date.now()));
  }

  save(value: Sessions) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
      this.saved.set(value);
    } catch {
      this.broken.set(true);
    }
  }
}
