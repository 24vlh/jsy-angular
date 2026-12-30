import { computed, linkedSignal, type Signal, untracked, type WritableSignal } from "@angular/core";
import { reasonOf } from "../reason";
import { sameValue } from "../same";

export interface JsySettingOptions<Value> {
  /** What counts now, as the server or the device said it last. */
  value(): Value;
  /**
   * Send a wish. Return what counts now when it can differ from the wish. Throw an error with the
   * reason when it is refused. The wish goes on when the person leaves the page.
   */
  save(wish: Value): Promise<Value | undefined> | Promise<void>;
  /** Whose setting it is, such as the ID of a device. Another subject starts with what counts there. */
  subject?(): unknown;
  /** After this many milliseconds the row says that no answer came yet. */
  readonly patience?: number;
}

interface Wish<Value> {
  readonly value: Value;
}

/** One setting between the wish of a person and the answer of whoever keeps it. */
export class JsySettingValue<Value> {
  private readonly options: JsySettingOptions<Value>;
  /** @internal */
  readonly subject: Signal<unknown>;
  private readonly counts: WritableSignal<Value>;
  private readonly wish: WritableSignal<Wish<Value> | null>;
  private readonly slow: WritableSignal<boolean>;
  private readonly refusal: WritableSignal<{ readonly reason: string | null } | null>;
  private running: { readonly subject: unknown } | null = null;

  /** What the control shows: the wish while it waits, otherwise what counts. */
  readonly value: Signal<Value>;
  readonly waiting: Signal<boolean>;
  /** No answer came in the usual time. Nobody knows yet whether the wish counts. */
  readonly late: Signal<boolean>;
  /** The last wish was refused, and the earlier value counts. */
  readonly refused: Signal<boolean>;
  /** Why it was refused, in the words of the application. */
  readonly failure: Signal<string | null>;

  constructor(options: JsySettingOptions<Value>) {
    this.options = options;
    this.subject = computed(() => options.subject?.() ?? null, { equal: sameValue });
    const given = computed(() => options.value(), { equal: sameValue });
    // An answer to a wish counts until the next reading says something else.
    this.counts = linkedSignal({
      source: () => ({ given: given(), subject: this.subject() }),
      computation: (now) => now.given,
    });
    this.wish = linkedSignal<unknown, Wish<Value> | null>({
      source: this.subject,
      computation: () => null,
    });
    this.slow = linkedSignal({ source: this.subject, computation: () => false });
    this.refusal = linkedSignal<unknown, { readonly reason: string | null } | null>({
      source: () => ({ given: given(), subject: this.subject() }),
      computation: () => null,
    });
    this.value = computed(() => {
      const wish = this.wish();
      return wish ? wish.value : this.counts();
    });
    // A reading can bring the news before the answer does, or in place of an answer that never comes.
    this.waiting = computed(() => {
      const wish = this.wish();
      return !!wish && !(this.slow() && sameValue(given(), wish.value));
    });
    this.late = computed(() => this.slow() && this.waiting());
    this.refused = computed(() => !!this.refusal());
    this.failure = computed(() => this.refusal()?.reason ?? null);
  }

  /** What the person wants. While an earlier wish waits, only the newest one goes out after it. */
  choose(value: Value) {
    untracked(() => {
      if (sameValue(value, this.value())) return;
      this.refusal.set(null);
      this.wish.set({ value });
      // Two wishes at once could arrive in the wrong order. One that nobody answers holds none back.
      const busy = this.running && sameValue(this.running.subject, this.subject());
      if (!busy || this.slow()) void this.send();
    });
  }

  private async send() {
    const run = { subject: untracked(this.subject) };
    this.running = run;
    let sent = untracked(this.wish);
    while (sent) {
      const answer = await this.ask(sent.value, run);
      // A newer attempt or another subject took over.
      if (this.running !== run) return;
      if (!sameValue(run.subject, untracked(this.subject))) break;
      const next = untracked(this.wish);
      if (answer.accepted) this.counts.set(answer.value);
      const changed = next && !sameValue(next.value, sent.value);
      if (changed && !sameValue(next.value, untracked(this.counts))) {
        sent = next;
        continue;
      }
      this.wish.set(null);
      this.slow.set(false);
      if (!answer.accepted && next && !changed) this.refusal.set({ reason: answer.reason });
      break;
    }
    this.running = null;
  }

  private async ask(value: Value, run: object) {
    this.slow.set(false);
    const timer = setTimeout(() => {
      if (this.running === run) this.slow.set(true);
    }, this.options.patience ?? 10_000);
    try {
      const said = await this.options.save(value);
      return { accepted: true, value: said === undefined ? value : (said as Value) } as const;
    } catch (error) {
      return { accepted: false, reason: reasonOf(error) } as const;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** A setting that counts once somebody confirms it, for a switch, a list or a field in its own row. */
export function setting<Value>(options: JsySettingOptions<Value>) {
  return new JsySettingValue(options);
}
