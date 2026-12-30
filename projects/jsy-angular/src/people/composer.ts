import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { composes } from "../composing";
import { injectLabels, type JsyComposerLabels } from "../labels";
import { reasonOf } from "../reason";
import { JSY_STORE } from "../store";

/**
 * A field that grows with the words. It counts them, keeps a draft on this device and shows a send
 * that failed. The words stay in the field until "send" is through.
 */
@Component({
  selector: "form[jsyComposer]",
  host: {
    class: "jsy-composer",
    method: "post",
    novalidate: "",
    "[attr.data-jsy-over]": "over() ? '' : null",
    "(submit)": "submit($event)",
    "(keydown)": "key($event)",
  },
  imports: [JsyButton],
  template: `
    <div class="jsy-composer__frame">
      <textarea #field class="jsy-composer__text" name="text" [attr.aria-label]="label()" [placeholder]="placeholder()"
        [readOnly]="busy()" [attr.aria-invalid]="over() ? 'true' : null" (input)="typed(field.value)"></textarea>
      <div class="jsy-composer__foot">
        <span class="jsy-composer__count">{{ note() }}</span>
        @if (cancellable()) {
          <button jsyButton type="button" variant="quiet" [disabled]="busy()" (click)="cancel()">{{ words().cancel }}</button>
        }
        <button #sender jsyButton type="submit" variant="primary" [busy]="busy()">{{ button() ?? words().send }}</button>
      </div>
    </div>
    @if (failure(); as reason) {
      <div class="jsy-notice jsy-notice--error jsy-notice--row" role="alert">
        <div class="jsy-notice__content">
          <strong class="jsy-notice__title">{{ words().failed }}</strong>
          <p class="jsy-notice__message">{{ reason }}</p>
          <div class="jsy-notice__actions"><button jsyButton type="submit">{{ words().retry }}</button></div>
        </div>
      </div>
    }
    <output class="jsy-sr-only">{{ spoken() }}</output>
  `,
})
export class JsyComposer {
  /** What to write, such as "Write a comment". */
  readonly label = input.required<string>();
  /** Send the words. Throw an Error with words for people when they did not arrive. */
  readonly send = input.required<(text: string) => Promise<unknown>>();
  /** The words on the button. */
  readonly button = input<string | null>(null);
  readonly placeholder = input("");
  /** The words to change. */
  readonly text = input("");
  /** The most characters that the server takes. Nothing is cut off. */
  readonly limit = input<number | null>(null);
  /** Keep a draft under this name until the words are sent. */
  readonly keepAs = input<string | null>(null);
  readonly cancellable = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsyComposerLabels>>({});
  readonly sent = output<void>();
  readonly cancelled = output<void>();

  protected readonly words = injectLabels(
    "composer",
    {
      send: "Send",
      cancel: "Cancel",
      count: (used, limit) => `${used} of ${limit}`,
      over: (count) => (count === 1 ? "1 character too many" : `${count} characters too many`),
      draft: "Your draft",
      draftSaved: "Draft saved",
      sending: "Sending",
      failed: "Not sent",
      failedDetail: "The server did not answer. Your words are still here.",
      retry: "Try again",
    },
    this.labels,
  );
  protected readonly busy = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly spoken = signal("");
  private readonly value = signal("");
  private readonly kept = signal<"no" | "found" | "saved">("no");
  private readonly excess = computed(() => {
    const limit = this.limit();
    return limit === null ? 0 : Math.max(0, this.value().length - limit);
  });
  protected readonly over = computed(() => this.excess() > 0);
  protected readonly note = computed(() => {
    const used = this.value().length;
    if (!used) return "";
    const words = this.words();
    const limit = this.limit();
    const kept = { no: "", found: words.draft, saved: words.draftSaved }[this.kept()];
    const count = limit === null ? "" : words.count(used, limit);
    return [this.over() ? words.over(this.excess()) : count, kept].filter(Boolean).join(" · ");
  });
  private readonly store = inject(JSY_STORE);
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>("field");
  private readonly sender = viewChild.required<ElementRef<HTMLButtonElement>>("sender");
  private saving?: ReturnType<typeof setTimeout>;
  private gone = false;

  constructor() {
    afterNextRender(() => {
      const name = this.keepAs();
      const draft = name ? this.store.read(name) : null;
      // Someone may have typed before the page was taken over.
      const typed = this.field().nativeElement.value;
      if (!typed && draft) this.kept.set("found");
      this.value.set(typed || draft || this.text());
    });
    afterRenderEffect(() => {
      const value = this.value();
      const field = this.field().nativeElement;
      if (field.value !== value) field.value = value;
    });
    effect(() => {
      this.spoken.set(this.over() ? this.words().over(untracked(this.excess)) : "");
    });
    inject(DestroyRef).onDestroy(() => {
      this.gone = true;
      this.flush();
    });
  }

  /** Continue at the end of the words. */
  focus(options?: FocusOptions) {
    untracked(() => {
      const field = this.field().nativeElement;
      field.focus(options);
      field.setSelectionRange(field.value.length, field.value.length);
    });
  }

  /** True when words would be lost with the composer. */
  unsaved() {
    const value = this.value();
    return !this.keepAs() && value.trim() !== "" && value !== this.text();
  }

  protected typed(text: string) {
    this.value.set(text);
    this.failure.set(null);
    this.kept.set("no");
    if (!this.keepAs()) return;
    clearTimeout(this.saving);
    this.saving = setTimeout(() => {
      this.flush();
      this.kept.set("saved");
    }, 500);
  }

  protected key(event: KeyboardEvent) {
    if (composes(event) || this.busy()) return;
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void this.deliver();
    } else if (event.key === "Escape" && this.cancellable() && !this.unsaved()) {
      // Escape closes the composer. A draft waits for the next time.
      event.preventDefault();
      event.stopPropagation();
      this.flush();
      this.cancelled.emit();
    }
  }

  protected submit(event: Event) {
    event.preventDefault();
    void this.deliver();
  }

  protected cancel() {
    this.forget();
    this.cancelled.emit();
  }

  private async deliver() {
    if (this.busy()) return;
    const text = this.value().trim();
    if (!text || this.over()) return this.field().nativeElement.focus();
    this.flush();
    // The message leaves together with its own button.
    const button = this.sender().nativeElement;
    const { activeElement } = button.ownerDocument;
    if (this.failure() && activeElement !== this.field().nativeElement) button.focus();
    this.failure.set(null);
    this.spoken.set(this.words().sending);
    this.busy.set(true);
    try {
      await this.send()(text);
      this.forget();
      this.value.set("");
      this.spoken.set("");
      if (!this.gone) this.sent.emit();
    } catch (error) {
      this.spoken.set("");
      this.failure.set(reasonOf(error) ?? this.words().failedDetail);
    } finally {
      this.busy.set(false);
    }
  }

  private flush() {
    if (this.saving === undefined) return;
    clearTimeout(this.saving);
    this.saving = undefined;
    const name = this.keepAs();
    if (name) this.store.write(name, this.value().trim() ? this.value() : null);
  }

  private forget() {
    clearTimeout(this.saving);
    this.saving = undefined;
    const name = this.keepAs();
    if (name) this.store.write(name, null);
  }
}
