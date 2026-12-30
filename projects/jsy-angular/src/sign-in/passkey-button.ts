import { fingerprintIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyPasskeyLabels } from "../labels";
import { reasonOf } from "../reason";
import { JsyPasskeyError, passkeysPossible } from "./passkey";
import type { JsyPasskeyFailure } from "./passkey-state";

/** "unknown" means that the server does not know this passkey, for example after it was removed. */
export type JsyPasskeyResult = "done" | "unknown";

type Problem = JsyPasskeyFailure | "unknown";

/**
 * One press instead of a password. It shows that the device is waiting, lets people stop and says
 * what to do when it did not work. Without passkeys in the browser there is no button.
 */
@Component({
  selector: "jsy-passkey",
  imports: [JsyButton, JsyIcon],
  host: { class: "jsy-stack jsy-stack--tight" },
  template: `
    @if (notice(); as problem) {
      <div #message class="jsy-notice" role="group" tabindex="-1"
        [attr.aria-labelledby]="id + '-title'" [attr.aria-describedby]="id + '-detail'"
        [class.jsy-notice--error]="problem.error">
        <div class="jsy-notice__content">
          <strong class="jsy-notice__title" [id]="id + '-title'">{{ problem.title }}</strong>
          <p class="jsy-notice__message" [id]="id + '-detail'">{{ problem.detail }}</p>
        </div>
      </div>
    }
    @if (possible()) {
      <button #button jsyButton type="button" [variant]="variant()" [busy]="waiting()" [disabled]="disabled()" (click)="start()">
        <svg [jsyIcon]="icon"></svg> <span>{{ waiting() ? words().waiting : words().start }}</span>
      </button>
      @if (waiting()) {
        <button jsyButton type="button" variant="quiet" (click)="stop()">{{ words().stop }}</button>
      }
      <ng-content/>
    }
    <output class="jsy-sr-only">{{ waiting() ? words().waitingDetail : "" }}</output>
  `,
})
export class JsyPasskeyButton {
  /**
   * Everything between the press and the answer of the server: fetch the options, call
   * signInWithPasskey() or createPasskey() with the signal, then let the server check the result.
   */
  readonly run = input.required<(signal: AbortSignal) => Promise<JsyPasskeyResult>>();
  /** "primary" where the passkey is the main way in. */
  readonly variant = input<"default" | "primary">("default");
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsyPasskeyLabels>>({});
  /** The server accepted the passkey. */
  readonly finished = output<void>();

  protected readonly icon: JsyIconData = fingerprintIcon;
  protected readonly id = uniqueId("passkey");
  protected readonly words = injectLabels(
    "passkey",
    {
      start: "Sign in with a passkey",
      waiting: "Waiting for your device",
      waitingDetail: "Waiting for your device. Follow the steps there.",
      stop: "Stop waiting",
      cancelled: "No passkey was used",
      cancelledDetail: "Nothing was sent. Try again or use your password.",
      unknown: "This passkey no longer works here",
      unknownDetail: "Sign in with your password and create a new passkey in your account.",
      exists: "This device already has a passkey",
      existsDetail: "You can use it the next time you sign in.",
      unsupported: "No passkeys in this browser",
      unsupportedDetail: "Sign in with your password. A passkey needs a current browser.",
      failed: "That did not work",
      failedDetail: "Try again or use your password.",
    },
    this.labels,
  );
  // Nearly every browser has them, so the server shows the button.
  protected readonly possible = signal(true);
  protected readonly waiting = signal(false);
  private readonly problem = signal<{ readonly kind: Problem; readonly detail?: string } | null>(
    null,
  );
  protected readonly notice = computed(() => {
    const problem = this.problem();
    if (!problem) return null;
    const { kind, detail } = problem;
    const words = this.words();
    return {
      title: words[kind],
      detail: detail ?? words[`${kind}Detail`],
      error: kind === "unknown" || kind === "failed",
    };
  });
  private readonly message = viewChild<ElementRef<HTMLElement>>("message");
  private readonly button = viewChild<ElementRef<HTMLElement>>("button");
  private attempt: AbortController | null = null;
  private next: "message" | "button" | null = null;

  constructor() {
    afterNextRender(() => {
      if (passkeysPossible()) return;
      this.possible.set(false);
      this.problem.set({ kind: "unsupported" });
    });
    afterRenderEffect(() => {
      const place = this.next === "message" ? this.message() : this.button();
      this.waiting();
      this.problem();
      if (!this.next) return;
      this.next = null;
      place?.nativeElement.focus();
    });
    inject(DestroyRef).onDestroy(() => this.attempt?.abort());
  }

  protected async start() {
    if (this.waiting()) return;
    const attempt = new AbortController();
    this.attempt = attempt;
    this.problem.set(null);
    this.waiting.set(true);
    try {
      const result = await this.run()(attempt.signal);
      if (this.attempt !== attempt) return;
      this.end();
      if (result === "done") this.finished.emit();
      else this.tell({ kind: "unknown" });
    } catch (error) {
      if (this.attempt !== attempt) return;
      this.end();
      this.tell(
        error instanceof JsyPasskeyError
          ? { kind: error.reason }
          : { kind: "failed", detail: reasonOf(error) ?? undefined },
      );
    }
  }

  protected stop() {
    const { attempt } = this;
    this.end();
    this.problem.set({ kind: "cancelled" });
    this.next = "button";
    attempt?.abort();
  }

  private end() {
    this.attempt = null;
    this.waiting.set(false);
  }

  private tell(problem: { readonly kind: Problem; readonly detail?: string }) {
    this.next = "message";
    this.problem.set(problem);
  }
}
