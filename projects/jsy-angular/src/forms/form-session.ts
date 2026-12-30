import {
  computed,
  DestroyRef,
  effect,
  Injector,
  inject,
  type Signal,
  signal,
  untracked,
  type WritableSignal,
} from "@angular/core";
import { askBeforeLeaving } from "../ask-before-leaving";
import { JsyConfirm } from "../confirm";
import { JsyConnection } from "../connection";
import { injectLabels, type JsyFormSessionLabels } from "../labels";
import { reasonOf } from "../reason";
import { sameValue } from "../same";
import { JSY_STORE, writeChange } from "../store";

export type JsySaveState =
  "unchanged" | "changed" | "saving" | "saved" | "failed" | "offline" | "conflict";

/** Throw this from "save" when someone else changed the record in the meantime. */
export class JsyConflict<Value> extends Error {
  constructor(readonly theirs: Value) {
    super("The record changed in the meantime.");
  }
}

export interface JsySaveContext<Value> {
  /** The saved record that the changes start from. */
  readonly base: Value;
  /** The reader saw the other version and wants to keep their own. */
  readonly overwrite: boolean;
}

export interface JsyFormSessionOptions<Value> {
  /** The values of the form. Signal Forms takes the same signal as its model. */
  readonly draft: WritableSignal<Value>;
  /** Send the values. Return the record as the server stored it, if it differs. */
  readonly save: (
    value: Value,
    context: JsySaveContext<Value>,
  ) => Promise<Value | undefined> | Promise<void>;
  /** Keep unsaved changes under this name until they are saved. Leave it out for private data. */
  readonly keepAs?: string;
  /** Save by itself after this many milliseconds without a change. */
  readonly autosave?: number;
  readonly equal?: (a: Value, b: Value) => boolean;
}

export const FORM_SESSION_WORDS: JsyFormSessionLabels = {
  problems: (count) =>
    count === 1 ? "One entry needs a change" : `${count} entries need a change`,
  unchanged: "No changes",
  changed: "Not saved yet",
  saving: "Saving",
  saved: "Saved",
  failed: "Not saved. Your changes are still here.",
  offline: "No connection. Your changes are sent when it is back.",
  conflict: "Someone else changed this record.",
  restored: "Unsaved changes from your last visit are back.",
  save: "Save",
  retry: "Try again",
  discard: "Discard changes",
  keepMine: "Keep my version",
  useTheirs: "Use the other version",
  leaveTitle: "Leave without saving?",
  leaveMessage: "Your changes are not saved.",
  leave: "Leave",
  stay: "Stay here",
};

/** What happens to the values of one form between the first change and the saved record. */
export class JsyFormSession<Value> {
  private readonly injector = inject(Injector);
  private readonly store = inject(JSY_STORE);
  private readonly connection = inject(JsyConnection);
  private readonly words = injectLabels("formSession", FORM_SESSION_WORDS);

  private readonly saved: WritableSignal<Value>;
  private readonly phase = signal<"idle" | "saving" | "failed" | "offline" | "conflict">("idle");
  private readonly time = signal<number | null>(null);
  private readonly reason = signal<string | null>(null);
  private readonly other = signal<{ readonly value: Value } | null>(null);
  private readonly returned = signal(false);
  /** The entry in the store belongs to this record. */
  private kept = false;
  private work: Promise<boolean> | null = null;
  private gone = false;

  /** The record as it is saved now. */
  readonly base: Signal<Value>;
  readonly changed: Signal<boolean>;
  readonly state: Signal<JsySaveState>;
  /** When the last save succeeded. */
  readonly savedAt = this.time.asReadonly();
  /** Why the last save failed, in the words of the application. */
  readonly failure = this.reason.asReadonly();
  /** The version of someone else after a conflict. */
  readonly theirs = computed(() => this.other()?.value);
  /** True after unsaved changes of an earlier visit came back. */
  readonly restored = this.returned.asReadonly();

  constructor(private readonly options: JsyFormSessionOptions<Value>) {
    this.saved = signal(untracked(options.draft));
    this.base = this.saved.asReadonly();
    const equal = options.equal ?? sameValue;
    this.changed = computed(() => !equal(options.draft(), this.saved()));
    this.state = computed(() => {
      const phase = this.phase();
      if (phase !== "idle") return phase;
      if (this.changed()) return "changed";
      return this.time() === null ? "unchanged" : "saved";
    });
    this.restore();
    this.keep();
    askBeforeLeaving(this.changed);
    effect((cleanup) => {
      options.draft();
      const { autosave } = options;
      if (autosave === undefined || this.state() !== "changed") return;
      const timer = setTimeout(() => void this.save(), autosave);
      cleanup(() => clearTimeout(timer));
    });
    effect(() => {
      if (this.connection.online() && untracked(this.phase) === "offline")
        untracked(() => void this.save());
    });
    inject(DestroyRef).onDestroy(() => {
      this.gone = true;
    });
  }

  /** Start from another record, for example after it arrived from the server. */
  load(value: Value) {
    untracked(() => {
      this.saved.set(value);
      this.options.draft.set(value);
      this.settle();
      this.time.set(null);
      this.returned.set(false);
      this.restore();
      // What does not fit this record will not fit a later one.
      const { keepAs } = this.options;
      if (keepAs && !this.returned()) writeChange(this.store, keepAs, null);
    });
  }

  /** True when the values are saved. A second call waits for the first and sends what is new. */
  save(): Promise<boolean> {
    return untracked(() => this.send(false));
  }

  /** Go back to the saved record. */
  discard() {
    untracked(() => {
      if (this.changed()) this.options.draft.set(this.saved());
      this.settle();
    });
  }

  /** After a conflict: save these values over the other version. */
  keepMine() {
    return untracked(() => {
      const other = this.other();
      if (!other) return Promise.resolve(false);
      this.saved.set(other.value);
      return this.send(true);
    });
  }

  /** After a conflict: drop these values. */
  useTheirs() {
    untracked(() => {
      const other = this.other();
      if (!other) return;
      this.saved.set(other.value);
      this.options.draft.set(other.value);
      this.settle();
    });
  }

  /** For canDeactivate of a route. Asks only when something would be lost. */
  canLeave = (): boolean | Promise<boolean> =>
    untracked(() => {
      if (!this.changed() && this.phase() !== "saving") return true;
      const words = this.words();
      return this.injector.get(JsyConfirm).ask({
        title: words.leaveTitle,
        message: words.leaveMessage,
        tone: "negative",
        labels: { confirm: words.leave, cancel: words.stay },
      });
    });

  private async send(overwrite: boolean): Promise<boolean> {
    while (this.work) await this.work;
    if (!this.changed()) {
      this.settle();
      return true;
    }
    if (!this.connection.online()) {
      this.phase.set("offline");
      return false;
    }
    this.work = this.attempt(untracked(this.options.draft), overwrite);
    try {
      return await this.work;
    } finally {
      this.work = null;
    }
  }

  private async attempt(value: Value, overwrite: boolean) {
    this.phase.set("saving");
    this.reason.set(null);
    try {
      const stored = (await this.options.save(value, { base: this.saved(), overwrite })) ?? value;
      if (this.gone) return true;
      // Later edits stay. Only untouched values take what the server made of them.
      const untouched = (this.options.equal ?? sameValue)(this.options.draft(), value);
      this.saved.set(stored);
      if (untouched) this.options.draft.set(stored);
      this.time.set(Date.now());
      this.settle();
      return true;
    } catch (error) {
      if (this.gone) return false;
      if (error instanceof JsyConflict) {
        this.other.set({ value: error.theirs });
        this.phase.set("conflict");
      } else if (this.connection.online()) {
        this.reason.set(reasonOf(error));
        this.phase.set("failed");
      } else this.phase.set("offline");
      return false;
    }
  }

  private settle() {
    this.other.set(null);
    this.reason.set(null);
    this.phase.set("idle");
  }

  private restore() {
    const { keepAs, draft } = this.options;
    const text = keepAs ? this.store.read(keepAs) : null;
    if (!text) return;
    try {
      const kept = JSON.parse(text) as { base: Value; draft: Value };
      // Changes that start from an older record could undo the work of someone else.
      if (!sameValue(kept.base, this.saved())) return;
      draft.set(kept.draft);
      this.returned.set(true);
      this.kept = true;
    } catch {
      // An unreadable entry is replaced by the next change.
    }
  }

  private keep() {
    const { keepAs, draft } = this.options;
    if (!keepAs) return;
    effect((cleanup) => {
      if (!this.changed()) {
        // Before load() brings the record, an entry of an earlier visit has to stay.
        if (this.kept) this.store.write(keepAs, null);
        this.kept = false;
        untracked(() => this.returned.set(false));
        return;
      }
      const text = JSON.stringify({ base: this.saved(), draft: draft() });
      const timer = setTimeout(() => {
        this.store.write(keepAs, text);
        this.kept = true;
      }, 300);
      cleanup(() => clearTimeout(timer));
    });
  }
}

/** Create a session in the class of a component. */
export function formSession<Value>(options: JsyFormSessionOptions<Value>) {
  return new JsyFormSession(options);
}
