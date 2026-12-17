import type { JsyCodeCopyRequest, JsyCodeFile } from "@24vlh/jsy-angular/operations";
import { computed, Injectable, signal } from "@angular/core";

@Injectable()
export class BadgeSourceService {
  readonly version = signal(1);
  readonly holding = signal(false);
  readonly holdNext = signal(false);
  readonly releaseReply = signal<(() => void) | null>(null);
  readonly files = computed<readonly JsyCodeFile[]>(() => {
    const revision = String(this.version());
    const label = this.version() === 1 ? "Connected" : "Online";
    return [
      {
        id: "markup",
        name: "status.html",
        revision,
        source: `<span id="connection" role="status" class="jsy-status jsy-status--positive">
  ${label}
</span>`,
      },
      {
        id: "script",
        name: "status.js",
        revision,
        source: `const badge = document.querySelector("#connection");

function showConnection(online) {
  badge.textContent = online ? "${label}" : "Offline";
  badge.classList.toggle("jsy-status--positive", online);
}`,
      },
      {
        id: "notes",
        name: "notes.txt",
        revision,
        copyAllowed: false,
        source: `Version ${revision} displays “${label}” when a connection is available.
Load status.js after the badge and call showConnection when the connection changes.
These notes are for reading only.`,
      },
    ];
  });

  async copy(request: JsyCodeCopyRequest) {
    const hold = this.holdNext();
    this.holdNext.set(false);
    if (hold) this.holding.set(true);
    let result: "copied" | "denied";
    try {
      await navigator.clipboard.writeText(request.source);
      result = "copied";
    } catch {
      result = "denied";
    }
    // Only the acknowledgement waits. The write starts in the user's click handler.
    if (hold) this.releaseReply.set(() => request.complete(result));
    else request.complete(result);
  }

  release() {
    this.releaseReply()?.();
    this.releaseReply.set(null);
    this.holding.set(false);
  }
}
