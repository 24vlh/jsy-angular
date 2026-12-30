import type { JsyReviewAttempt, JsyReviewSnapshot } from "@24vlh/jsy-angular/operations";
import { computed, DestroyRef, Injectable, inject, signal } from "@angular/core";

/** The timer stands for the server. */
@Injectable()
export class ReportScheduleService {
  readonly reply = signal("applies");
  readonly rhythm = signal("every week");
  readonly message = signal("");
  readonly attempt = signal<JsyReviewAttempt | null>(null);
  private readonly version = signal(1);
  private timer?: ReturnType<typeof setTimeout>;

  private readonly proposed = computed(() =>
    this.rhythm() === "every week" ? "every day" : "every week",
  );
  readonly plan = computed<JsyReviewSnapshot>(() => ({
    reviewId: this.version(),
    target: "Harbour",
    scope: "Tide, wind and visibility reports",
    actor: "Report editor",
    revision: `Version ${this.version()}`,
    changes: [{ label: "Schedule", current: this.rhythm(), proposed: this.proposed() }],
    consequences: ["12 people get the next report at the new time.", "Old reports stay."],
    phrase: "Harbour",
  }));

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  /** The number names what the person saw. A newer version needs a new review. */
  confirm(reviewId: number) {
    if (this.attempt() || reviewId !== this.version()) return;
    const attemptId = `change-${reviewId}`;
    this.message.set("");
    this.attempt.set({ attemptId, kind: "pending", message: "Sending the change" });
    this.timer = setTimeout(() => {
      const reply = this.reply();
      if (reply === "applies") this.apply();
      else if (reply === "refuses") this.finish("The server refused. Nothing changed.");
      else this.attempt.set({ attemptId, kind: "unknown", message: "No answer from the server" });
    }, 700);
  }

  /** Ask what happened to the first attempt. Sending it again could change it twice. */
  inspect() {
    this.attempt.update(
      (attempt) => attempt && { ...attempt, kind: "checking", message: "Asking" },
    );
    this.timer = setTimeout(() => this.apply(), 700);
  }

  changeElsewhere() {
    this.version.update((version) => version + 1);
  }

  private apply() {
    this.rhythm.set(this.proposed());
    this.changeElsewhere();
    this.finish(`Reports now go out ${this.rhythm()}.`);
  }

  private finish(message: string) {
    this.attempt.set(null);
    this.message.set(message);
  }
}
