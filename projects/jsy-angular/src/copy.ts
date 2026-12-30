import { copyIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  effect,
  input,
  linkedSignal,
  viewChild,
} from "@angular/core";
import { JsyButton } from "./button";
import { codeWords } from "./code-words";
import { copyShown } from "./copy-shown";
import { JsyIcon, type JsyIconData } from "./icon";
import { injectLabels, type JsyCopyLabels } from "./labels";

/** One value with a button that copies it. If copying is not allowed, the value is selected. */
@Component({
  selector: "jsy-copy",
  imports: [JsyButton, JsyIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "jsy-copy" },
  template: `
    <code #source class="jsy-copy__value">@for (word of pieces(); track $index) {@if (word.whole) {<span class="jsy-whole">@for (part of word.parts; track $index) {@if ($index) {<wbr>}{{ part }}}</span>} @else {{{ word.parts[0] }}}}</code>
    <button type="button" jsyButton variant="quiet" [class.jsy-button--copied]="result() === 'copied'"
      [attr.aria-label]="label()" (click)="copy()">
      <svg [jsyIcon]="icon()"></svg>
      @if (result()) { <span>{{ message() }}</span> }
    </button>
    <output class="jsy-sr-only">{{ message() }}</output>
  `,
})
export class JsyCopy {
  readonly value = input.required<string>();
  /** Name what the button copies, for example Copy the address. */
  readonly label = input.required<string>();
  /** How people read the value when that differs from what is copied, such as a key in groups. */
  readonly shown = input<string | null>(null);
  readonly icon = input<JsyIconData>(copyIcon);
  readonly labels = input<Partial<JsyCopyLabels>>({});

  protected readonly pieces = computed(() => codeWords(this.shown() ?? this.value()));
  private readonly words = injectLabels(
    "copy",
    { copied: "Copied", manual: "Selected. Press Ctrl+C to copy." },
    this.labels,
  );

  // A new value has not been copied yet.
  protected readonly result = linkedSignal<string, "copied" | "selected" | null>({
    source: this.value,
    computation: () => null,
  });
  private readonly source = viewChild.required<ElementRef<HTMLElement>>("source");

  constructor() {
    effect((cleanup) => {
      // The advice to copy by hand stays until the value changes.
      if (this.result() !== "copied") return;
      const timer = setTimeout(() => this.result.set(null), 4000);
      cleanup(() => clearTimeout(timer));
    });
  }

  protected message() {
    const result = this.result();
    if (!result) return "";
    return result === "copied" ? this.words().copied : this.words().manual;
  }

  protected async copy() {
    const result = await copyShown(this.source().nativeElement, this.value(), this.value);
    if (result) this.result.set(result);
  }
}
