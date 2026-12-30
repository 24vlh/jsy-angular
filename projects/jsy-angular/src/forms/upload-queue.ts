import { computed, DestroyRef, inject, type Signal, signal, untracked } from "@angular/core";
import { askBeforeLeaving } from "../ask-before-leaving";
import { reasonOf } from "../reason";
import { sameList } from "../same";
import {
  type JsyUpload,
  type JsyUploadContext,
  type JsyUploadRules,
  UploadRun,
  uploadSummary,
} from "./upload-state";

export interface JsyUploadOptions<Result> extends JsyUploadRules {
  /**
   * Send one file. Pass the signal to the request and report the progress. What it returns is
   * kept with the file. Throw an Error with words for people when it fails.
   */
  readonly send: (file: File, context: JsyUploadContext) => Promise<Result>;
  /** How many files travel at the same time. */
  readonly parallel?: number;
}

/** Files on their way. Keep it in a service, and they travel on while people visit other pages. */
export class JsyUploadQueue<Result = unknown> {
  readonly rules: JsyUploadRules;
  readonly items: Signal<readonly JsyUpload<Result>[]>;
  /** How many wait or travel. Ask before the last one is lost. */
  readonly open: Signal<number>;
  private readonly run: UploadRun<Result>;

  constructor({ send, parallel = 2, ...rules }: JsyUploadOptions<Result>) {
    const items = signal<readonly JsyUpload<Result>[]>([], { equal: sameList });
    this.rules = rules;
    this.items = items.asReadonly();
    this.open = computed(() => uploadSummary(items()).open);
    this.run = new UploadRun({
      send,
      parallel,
      rules,
      changed: (list) => items.set(list),
      explain: reasonOf,
    });
    askBeforeLeaving(computed(() => this.open() > 0));
    inject(DestroyRef).onDestroy(() => this.run.cancelAll());
  }

  add(files: readonly File[]) {
    untracked(() => this.run.add(files));
  }

  cancel(id: number) {
    untracked(() => this.run.cancel(id));
  }

  cancelAll() {
    untracked(() => this.run.cancelAll());
  }

  retry(id: number) {
    untracked(() => this.run.retry(id));
  }

  /** Every file that broke on its way, for example when the connection is back. */
  retryAll() {
    untracked(() => this.run.retryAll());
  }

  remove(id: number) {
    untracked(() => this.run.remove(id));
  }

  /** Take everything off the list that no longer travels. */
  clear() {
    untracked(() => this.run.clear());
  }
}

/** Create a queue in the class of a component or a service. */
export function uploadQueue<Result>(options: JsyUploadOptions<Result>) {
  return new JsyUploadQueue(options);
}
