import {
  Component,
  computed,
  type ElementRef,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyDialog } from "../dialog";
import { JsyField, JsyFieldControl } from "../forms/field";
import type { JsyFieldError } from "../forms/field-state";
import { uniqueId } from "../ids";
import type { JsyEditorLabels } from "../labels";
import type { Question } from "../question-line";
import { readAddress, typedAddress } from "./writing-state";

/** Where a link leads or a picture lies, and the words that stand for it. */
export interface JsyEditorTarget {
  readonly address: string;
  /** The words of the link, or what someone would see in the picture. */
  readonly words: string;
}

const MISSING: readonly JsyFieldError[] = [{ kind: "required" }];

/** Asks for a link or a picture. The answer is null when somebody leaves. */
@Component({
  selector: "jsy-editor-question",
  imports: [JsyButton, JsyDialog, JsyField, JsyFieldControl],
  template: `
    <dialog jsyDialog class="jsy-dialog--compact" [opened]="opened()" [titleId]="id + '-title'"
      (closeRequested)="opened.set(false)" (closed)="settled.emit(result)">
      <form novalidate (submit)="insert($event)">
        <header class="jsy-dialog__header">
          <h2 class="jsy-dialog__title" [id]="id + '-title'">{{ picture() ? labels().pictureTitle : labels().linkTitle }}</h2>
        </header>
        <div class="jsy-dialog__body jsy-stack">
          @if (!picture()) {
            <jsy-field [label]="labels().linkWords" [errors]="missing()" [touched]="tried()">
              <input #first jsyFieldControl class="jsy-text-input" autocomplete="off" [value]="words()" (input)="words.set(first.value)">
            </jsy-field>
          }
          <jsy-field [label]="labels().address" [error]="tried() && !target() ? labels().wrongAddress : null">
            <input #second jsyFieldControl class="jsy-text-input" inputmode="url" autocomplete="off" autocapitalize="off"
              spellcheck="false" placeholder="https://" [value]="address()" (input)="address.set(second.value)">
          </jsy-field>
          @if (picture()) {
            <jsy-field [label]="labels().description" [hint]="labels().descriptionHint" [errors]="missing()" [touched]="tried()">
              <textarea #last jsyFieldControl class="jsy-textarea" rows="2" [value]="words()" (input)="words.set(last.value)"></textarea>
            </jsy-field>
          }
        </div>
        <footer class="jsy-dialog__footer">
          <button jsyButton type="button" (click)="opened.set(false)">{{ labels().cancel }}</button>
          <button jsyButton type="submit" variant="primary">{{ labels().insert }}</button>
        </footer>
      </form>
    </dialog>
  `,
})
export class AddressQuestion implements Question<JsyEditorTarget | null> {
  readonly picture = input.required<boolean>();
  /** The words that were chosen in the text. */
  readonly chosen = input.required<string>();
  readonly labels = input.required<JsyEditorLabels>();
  readonly settled = output<JsyEditorTarget | null>();

  protected readonly id = uniqueId("editor-question");
  protected readonly opened = signal(true);
  protected readonly tried = signal(false);
  protected readonly words = linkedSignal(() => this.chosen().trim().replaceAll(/\s+/g, " "));
  /** Whoever chose an address in the text means it. */
  protected readonly address = linkedSignal(() => readAddress(this.chosen()) ?? "");
  protected readonly target = computed(() => typedAddress(this.address(), this.picture()));
  protected readonly missing = computed(() => (this.words().trim() ? [] : MISSING));
  protected result: JsyEditorTarget | null = null;
  private readonly first = viewChild<ElementRef<HTMLElement>>("first");
  private readonly second = viewChild.required<ElementRef<HTMLElement>>("second");
  private readonly last = viewChild<ElementRef<HTMLElement>>("last");

  focus() {
    const field = this.words() ? this.second() : (this.first() ?? this.second());
    field.nativeElement.focus();
  }

  protected insert(event: Event) {
    event.preventDefault();
    this.tried.set(true);
    const [address, words] = [this.target(), this.words().trim()];
    // The first field that needs something, in the order in which they stand.
    if (!words && !this.picture()) return this.first()?.nativeElement.focus();
    if (!address) return this.second().nativeElement.focus();
    if (!words) return this.last()?.nativeElement.focus();
    this.result = { address, words };
    this.opened.set(false);
  }
}
