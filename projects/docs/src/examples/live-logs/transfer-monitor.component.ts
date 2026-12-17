import { JsyButton, JsyDialog } from "@24vlh/jsy-angular";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  JsyLiveLog,
  type JsyLogEntry,
  type JsyLogLabels,
  type JsyLogReview,
  type JsyLogSelection,
} from "@24vlh/jsy-angular/operations";
import { Component, computed, inject, signal } from "@angular/core";
import { TransferFeed } from "./transfer-monitor.service";

@Component({
  selector: "transfer-monitor",
  imports: [JsyButton, JsyDialog, JsyField, JsyFieldControl, JsyLiveLog],
  providers: [TransferFeed],
  templateUrl: "./transfer-monitor.component.html",
})
export class TransferMonitor {
  readonly feed = inject(TransferFeed);
  readonly query = signal("");
  readonly source = signal("");
  readonly matches = computed(() => {
    const term = this.query().trim().toLowerCase();
    const source = this.source();
    return (entry: JsyLogEntry) =>
      (!source || entry.source === source) && entry.message.toLowerCase().includes(term);
  });
  readonly labels: JsyLogLabels = {
    region: "Transfer messages",
    pause: "Pause view",
    resume: "Resume view",
    following: "Following latest",
    paused: (count) => `View paused · ${count} new`,
    expired: (count) =>
      `Older lines expired from this feed · ${count}. Resume shows only the latest 12.`,
    empty: "No matching lines. Clear filters to see all sources.",
  };
  readonly selection: JsyLogSelection = {
    select: (line) => `Select ${line.source} ${line.message}`,
    review: (count, hidden) => `Review selected (${count})${hidden ? ` · ${hidden} hidden` : ""}`,
    clear: "Clear selection",
    resumeAndClear: "Resume and clear selection",
  };

  readonly review = signal<JsyLogReview | null>(null);
  readonly expired = computed(() => {
    const request = this.review();
    if (!request) return false;
    const live = this.feed.snapshot();
    if (request.streamId !== live.streamId) return true;
    const retained = new Map(live.entries.map((line) => [line.sequence, line]));
    return request.entries.some((line) => {
      const current = retained.get(line.sequence);
      return (
        !current ||
        current.time !== line.time ||
        current.source !== line.source ||
        current.message !== line.message
      );
    });
  });
  readonly text = computed(
    () =>
      this.review()
        ?.entries.map((line) => `${line.time}  ${line.source}  ${line.message}`)
        .join("\n") ?? "",
  );
  readonly result = signal("");
  readonly copying = signal(false);

  clearFilters() {
    this.source.set("");
    this.query.set("");
  }

  changeMachine(name: string) {
    this.closeReview();
    this.clearFilters();
    this.feed.switchTo(name);
  }

  inspect(request: JsyLogReview) {
    if (request.streamId === this.feed.snapshot().streamId) this.review.set(request);
  }

  closeReview() {
    this.review.set(null);
    this.result.set("");
    this.copying.set(false);
  }

  async copy(field: HTMLTextAreaElement) {
    const request = this.review();
    if (!request || this.expired() || this.copying()) return;
    this.copying.set(true);
    this.result.set("");
    try {
      await navigator.clipboard.writeText(this.text());
      if (this.review() === request && !this.expired())
        this.result.set("Copied the reviewed lines.");
    } catch {
      if (this.review() === request && !this.expired()) {
        field.focus();
        field.select();
        this.result.set("Clipboard unavailable. Copy the selected text manually.");
      }
    } finally {
      if (this.review() === request) this.copying.set(false);
    }
  }
}
