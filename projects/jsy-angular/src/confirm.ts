import {
  Component,
  type ElementRef,
  Injectable,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { JsyButton } from "./button";
import { JsyDialog } from "./dialog";
import { uniqueId } from "./ids";
import { injectLabels, type JsyConfirmLabels } from "./labels";
import { type Question, QuestionLine } from "./question-line";
import { reasonOf } from "./reason";

export interface JsyConfirmRequest {
  readonly title: string;
  readonly message?: string;
  /** What will happen, one line each. */
  readonly consequences?: readonly string[];
  readonly labels?: Partial<JsyConfirmLabels>;
  /** Use "negative" when something is lost. The dialog then starts on Cancel. */
  readonly tone?: "primary" | "negative";
  /** A word to type before the action becomes available. Never ask for a secret here. */
  readonly phrase?: string;
  /** Work to finish before the dialog closes. A failure stays in the dialog and can be repeated. */
  readonly run?: () => Promise<unknown>;
}

@Component({
  selector: "jsy-confirm-dialog",
  imports: [JsyButton, JsyDialog],
  template: `
    <dialog jsyDialog class="jsy-dialog--compact" role="alertdialog" [opened]="opened()" [titleId]="id + '-title'"
      [descriptionId]="request().message ? id + '-message' : null"
      (closeRequested)="answer(false)" (closed)="settled.emit(result)">
      <form (submit)="confirm($event)">
        <header class="jsy-dialog__header">
          <h2 class="jsy-dialog__title" [id]="id + '-title'">{{ request().title }}</h2>
        </header>
        <div class="jsy-dialog__body jsy-stack">
          @if (request().message; as message) { <p [id]="id + '-message'">{{ message }}</p> }
          @if (request().consequences?.length) {
            <ul>@for (line of request().consequences; track $index) { <li>{{ line }}</li> }</ul>
          }
          @if (request().phrase; as phrase) {
            <div class="jsy-field">
              <label class="jsy-field__label" [for]="id + '-phrase'">{{ words().type(phrase) }}</label>
              <input #typed class="jsy-text-input" autocomplete="off" autocapitalize="off" spellcheck="false"
                [id]="id + '-phrase'" [readOnly]="busy()" (input)="text.set(typed.value)">
            </div>
          }
          @if (failure(); as message) {
            <div class="jsy-notice jsy-notice--error" role="alert">
              <div class="jsy-notice__content">{{ message }}</div>
            </div>
          }
        </div>
        <footer class="jsy-dialog__footer">
          <button #cancel jsyButton type="button" [disabled]="busy()" (click)="answer(false)">{{ words().cancel }}</button>
          <button #accept jsyButton type="submit" [variant]="request().tone ?? 'primary'" [busy]="busy()"
            [disabled]="!ready()">{{ words().confirm }}</button>
        </footer>
      </form>
    </dialog>
  `,
})
class ConfirmDialog implements Question<boolean> {
  readonly request = input.required<JsyConfirmRequest>();
  readonly settled = output<boolean>();

  protected readonly id = uniqueId("confirm");
  protected readonly words = injectLabels(
    "confirm",
    {
      confirm: "Continue",
      cancel: "Cancel",
      type: (phrase) => `Type ${phrase} to continue`,
      failed: "That did not work. Nothing was confirmed. Try again.",
    },
    () => this.request().labels ?? {},
  );
  protected readonly opened = signal(true);
  protected readonly busy = signal(false);
  protected readonly text = signal("");
  protected readonly failure = signal<string | null>(null);
  protected result = false;
  private readonly cancel = viewChild.required<ElementRef<HTMLElement>>("cancel");
  private readonly accept = viewChild.required<ElementRef<HTMLElement>>("accept");
  private readonly typed = viewChild<ElementRef<HTMLElement>>("typed");

  protected ready() {
    const phrase = this.request().phrase;
    return phrase === undefined || this.text().trim() === phrase;
  }

  /** The safe answer has focus when something would be lost. */
  focus() {
    const safe = this.request().tone === "negative" ? this.cancel() : this.accept();
    (this.typed() ?? safe).nativeElement.focus();
  }

  protected answer(result: boolean) {
    if (this.busy()) return;
    this.result = result;
    this.opened.set(false);
  }

  protected async confirm(event: Event) {
    event.preventDefault();
    if (this.busy() || !this.ready()) return;
    const { run } = this.request();
    if (run) {
      this.failure.set(null);
      this.busy.set(true);
      try {
        await run();
      } catch (error) {
        this.failure.set(reasonOf(error) ?? this.words().failed);
        return;
      } finally {
        this.busy.set(false);
      }
    }
    this.answer(true);
  }
}

/** Ask one question and wait for the answer. A second question waits for the first. */
@Injectable({ providedIn: "root" })
export class JsyConfirm {
  private readonly questions = new QuestionLine();

  ask(request: JsyConfirmRequest): Promise<boolean> {
    return this.questions.next(() => this.questions.open(ConfirmDialog, { request }));
  }
}
