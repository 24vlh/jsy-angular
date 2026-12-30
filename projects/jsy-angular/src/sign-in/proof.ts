import {
  Component,
  computed,
  Injectable,
  InjectionToken,
  inject,
  input,
  output,
  type Provider,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyDialog } from "../dialog";
import { uniqueId } from "../ids";
import { injectLabels, type JsyProofLabels } from "../labels";
import { tellDeveloper } from "../problem";
import { type Question, QuestionLine } from "../question-line";
import { reasonOf } from "../reason";
import { JsyOneTimeCode } from "./one-time-code";
import { JsyPasskeyButton, type JsyPasskeyResult } from "./passkey-button";
import { JsyPassword } from "./password";
import {
  type JsyProofAnswer,
  type JsyProofWays,
  missingField,
  type OpenWays,
  openWays,
  proofAnswer,
} from "./proof-state";

/** How this application proves who somebody is. The server alone decides when, how and for how long. */
export interface JsyProofSource {
  /** The ways that the server names when it refuses something until then. Null for every other error. */
  wanted(error: unknown): JsyProofWays | null;
  /** Let the server check the answer. An Error with words for people says what is wrong. */
  check(answer: JsyProofAnswer, signal: AbortSignal): Promise<unknown>;
  /** The same as run of jsy-passkey: options, signInWithPasskey(), then the check of the server. */
  passkey?(signal: AbortSignal): Promise<JsyPasskeyResult>;
  /** The name that belongs to the password, so that a password manager offers the right one. */
  account?(): string | null;
}

export interface JsyProofQuestion {
  /** What goes on after the proof, such as "Delete the backup of Monday." */
  readonly message: string;
  readonly title?: string;
  readonly labels?: Partial<JsyProofLabels>;
}

const SOURCE = new InjectionToken<JsyProofSource>("JSY proof");

/**
 * Say how the application proves who somebody is, for all of it or for the route or component that
 * needs it. The function may use inject().
 */
export function provideJsyProof(source: () => JsyProofSource): Provider {
  return [{ provide: SOURCE, useFactory: source }, JsyProof];
}

@Component({
  selector: "jsy-proof-dialog",
  imports: [JsyButton, JsyDialog, JsyOneTimeCode, JsyPasskeyButton, JsyPassword],
  // A page that the browser keeps for the way back would show the password again.
  host: { "(window:pagehide)": "end(false)" },
  template: `
    <dialog jsyDialog class="jsy-dialog--compact" [opened]="opened()" [titleId]="id + '-title'"
      [descriptionId]="id + '-message'" (closeRequested)="end(false)" (closed)="settled.emit(proved)">
      <form novalidate (submit)="send($event)">
        <header class="jsy-dialog__header">
          <h2 class="jsy-dialog__title" [id]="id + '-title'">{{ question().title ?? words().title }}</h2>
        </header>
        <div class="jsy-dialog__body jsy-stack">
          <p [id]="id + '-message'">{{ question().message }}</p>
          @if (ways().passkey) {
            <jsy-passkey [run]="byPasskey" [labels]="passkeyWords()" [disabled]="busy()" (finished)="end(true)"/>
            @if (typed()) { <div class="jsy-separator jsy-separator--words">{{ words().or }}</div> }
          }
          @if (ways().password) {
            @if (account(); as name) { <input hidden type="text" autocomplete="username" [value]="name"> }
            <jsy-password [label]="words().password" [error]="missing() === 'password' ? words().missing : null"
              [readonly]="busy()" [(value)]="password"/>
          }
          @if (ways().code; as digits) {
            <jsy-one-time-code [label]="words().code" [length]="digits" [error]="missing() === 'code' ? words().missing : null"
              [readonly]="busy()" [(value)]="code"/>
          }
          @if (failure(); as message) {
            <div class="jsy-notice jsy-notice--error" role="alert">
              <div class="jsy-notice__content">{{ message }}</div>
            </div>
          }
        </div>
        <footer class="jsy-dialog__footer">
          <button jsyButton type="button" (click)="end(false)">{{ words().cancel }}</button>
          @if (typed()) {
            <button jsyButton type="submit" variant="primary" [busy]="busy()">{{ words().confirm }}</button>
          }
        </footer>
      </form>
    </dialog>
  `,
})
class ProofDialog implements Question<boolean> {
  readonly question = input.required<JsyProofQuestion>();
  readonly ways = input.required<OpenWays>();
  readonly source = input.required<JsyProofSource>();
  readonly settled = output<boolean>();

  protected readonly id = uniqueId("proof");
  protected readonly account = computed(() => this.source().account?.());
  protected readonly words = injectLabels(
    "proof",
    {
      title: "Confirm that it is you",
      confirm: "Continue",
      cancel: "Cancel",
      passkey: "Use a passkey",
      or: "or",
      password: "Your password",
      code: "Your code",
      missing: "This is still empty.",
      failed: "That did not work. Nothing was confirmed. Try again.",
      otherWay: "Nothing was confirmed. Try again or take another way.",
    },
    () => this.question().labels ?? {},
  );
  protected readonly passkeyWords = computed(() => {
    const { passkey, otherWay } = this.words();
    return {
      start: passkey,
      cancelledDetail: otherWay,
      unknownDetail: otherWay,
      unsupportedDetail: otherWay,
      failedDetail: otherWay,
    };
  });
  protected readonly typed = computed(() => this.ways().password || this.ways().code > 0);
  protected readonly opened = signal(true);
  protected readonly busy = signal(false);
  protected readonly password = signal("");
  protected readonly code = signal("");
  protected readonly failure = signal<string | null>(null);
  /** Somebody pressed Continue too early. Then the first open field says so until it is filled. */
  private readonly early = signal(false);
  protected readonly missing = computed(() => (this.early() ? this.open() : null));
  private readonly open = computed(() => missingField(this.ways(), this.password(), this.code()));
  private readonly passwordField = viewChild(JsyPassword);
  private readonly codeField = viewChild(JsyOneTimeCode);
  private attempt: AbortController | null = null;
  protected proved = false;

  protected readonly byPasskey = async (stop: AbortSignal): Promise<JsyPasskeyResult> =>
    (await this.source().passkey?.(stop)) ?? "unknown";

  /** A passkey stands first and has the focus from the browser. */
  focus() {
    if (!this.ways().passkey) (this.passwordField() ?? this.codeField())?.focus();
  }

  protected end(proved: boolean) {
    if (!this.opened()) return;
    this.proved = proved;
    this.attempt?.abort();
    this.attempt = null;
    this.password.set("");
    this.code.set("");
    this.early.set(false);
    this.opened.set(false);
  }

  protected async send(event: Event) {
    event.preventDefault();
    if (this.attempt || !this.opened()) return;
    const open = this.open();
    this.early.set(!!open);
    if (open) {
      (open === "password" ? this.passwordField() : this.codeField())?.focus();
      return;
    }
    const attempt = new AbortController();
    this.attempt = attempt;
    this.failure.set(null);
    this.busy.set(true);
    try {
      const answer = proofAnswer(this.ways(), this.password(), this.code());
      await this.source().check(answer, attempt.signal);
      if (this.attempt !== attempt) return;
      // It has arrived, so there is nothing left to stop.
      this.attempt = null;
      this.end(true);
    } catch (error) {
      // Somebody left meanwhile, and nobody waits for the reason.
      if (this.attempt !== attempt) return;
      this.attempt = null;
      this.failure.set(reasonOf(error) ?? this.words().failed);
      // A code works once.
      this.code.set("");
      (this.passwordField() ?? this.codeField())?.focus();
    } finally {
      this.busy.set(false);
    }
  }
}

/**
 * Asks somebody to prove that it is them, only when the server wants it. The work that it refused
 * then goes on by itself. One question at a time, and nothing of an answer is kept.
 */
@Injectable()
export class JsyProof {
  private readonly source = inject(SOURCE);
  private readonly questions = new QuestionLine();
  private proofs = 0;

  /**
   * Do the work. When the server wants a proof first, ask and do it once more. Null when somebody
   * cancelled, and then nothing was done. Every other failure goes to the caller.
   */
  run<Result extends NonNullable<unknown> | undefined | void>(
    work: () => Promise<Result>,
    question: JsyProofQuestion,
  ): Promise<Result | null> {
    return untracked(() => this.attempt(work, question));
  }

  /** Ask before the work, when the server has said in advance what it will want. */
  ask(ways: JsyProofWays, question: JsyProofQuestion): Promise<boolean> {
    return untracked(() => {
      const open = openWays(ways, !!this.source.passkey);
      if (open) return this.questions.next(() => this.open(open, question));
      tellDeveloper("JsyProof.ask() got no way that this application can ask for.");
      return Promise.resolve(false);
    });
  }

  private async attempt<Result>(work: () => Promise<Result>, question: JsyProofQuestion) {
    let asked = false;
    for (;;) {
      const before = this.proofs;
      try {
        return await work();
      } catch (error) {
        const ways = asked ? null : this.source.wanted(error);
        const open = ways && openWays(ways, !!this.source.passkey);
        if (!open) throw error;
        const goOn = await this.questions.next(async () => {
          // Somebody answered another question while this one waited. That may be enough.
          if (this.proofs !== before) return true;
          asked = true;
          return this.open(open, question);
        });
        if (!goOn) return null;
      }
    }
  }

  private async open(ways: OpenWays, question: JsyProofQuestion) {
    const proved = await this.questions.open(ProofDialog, {
      ways,
      question,
      source: this.source,
    });
    if (proved) this.proofs += 1;
    return proved;
  }
}
