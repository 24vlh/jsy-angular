import { copyIcon } from "@24vlh/jsy-css/icons/core.js";
import { NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  effect,
  Injector,
  inject,
  input,
  linkedSignal,
  model,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { injectLabels, type JsyCodeLabels } from "../labels";
import { codePieces, highlight, type JsyCodeLanguage, tokenLines } from "./code-state";

export const CODE_WORDS: JsyCodeLabels = {
  wrap: "Wrap lines",
  copy: "Copy",
  copyName: (filename) => `Copy ${filename}`,
  copied: (filename) => `${filename} copied`,
  manual: "Selected. Press Ctrl+C to copy.",
};

/** Source text to read and copy. If copying is not allowed, the text is selected instead. */
@Component({
  selector: "jsy-code-block",
  imports: [JsyIcon, JsyButton, NgTemplateOutlet],
  template: `
    <figure class="jsy-code">
      <figcaption class="jsy-code__header">
        <strong>{{ caption() }}</strong>
        <div class="jsy-code__tools">
          <button type="button" jsyButton [attr.aria-pressed]="wrapped()" (click)="wrapped.set(!wrapped())">
            {{ words().wrap }}
          </button>
          <button #copyButton type="button" jsyButton (click)="copy()"
            [attr.aria-label]="words().copyName(caption())" [disabled]="!copyAllowed() || !source()">
            <svg [jsyIcon]="copyIcon"></svg>
            {{ words().copy }}
          </button>
          <output>{{ message() }}</output>
        </div>
      </figcaption>
      <!-- A break opportunity outside code keeps a final newline in a manual browser selection. -->
      <pre class="jsy-code__source" dir="ltr" role="group" [class.jsy-code__source--scroll]="!wrapped()"
        [class.jsy-code__source--numbered]="showLines()" [tabIndex]="wrapped() ? -1 : 0"
        [attr.aria-label]="caption()"><code #listing>@if (plain()) {<ng-container>{{ source() }}</ng-container>}@else if (showLines()) {@for (line of lines(); track $index) {<span
          class="jsy-code__line"><ng-container [ngTemplateOutlet]="text" [ngTemplateOutletContext]="{ $implicit: line }"/></span>{{ $last ? "" : lineBreak }}}}@else {<ng-container
            [ngTemplateOutlet]="text" [ngTemplateOutletContext]="{ $implicit: pieces() }"/>}</code><wbr></pre>
    </figure>
    <ng-template #text let-pieces>@for (piece of pieces; track $index) {@if (piece.whole) {<span class="jsy-whole">@for (part of piece.parts; track $index) {@if ($index) {<wbr>}<ng-container
      [ngTemplateOutlet]="coloured" [ngTemplateOutletContext]="{ $implicit: part }"/>}</span>}@else {<ng-container
      [ngTemplateOutlet]="coloured" [ngTemplateOutletContext]="{ $implicit: piece.parts[0] }"/>}}</ng-template>
    <ng-template #coloured let-tokens>@for (token of tokens; track $index) {@if (token.look) {<span
      [class]="'jsy-code__' + token.look">{{token.text}}</span>}@else {{{token.text}}}}</ng-template>
  `,
})
export class JsyCodeBlock {
  readonly source = input.required<string>();
  /** Names the source, for example the file or what the command does. */
  readonly caption = input.required<string>();
  /** Colours for this language. Plain text by default. */
  readonly language = input<JsyCodeLanguage>("text");
  readonly wrapped = model(true);
  /** Line numbers. They show while the lines wrap. */
  readonly numbered = input(false, { transform: booleanAttribute });
  readonly copyAllowed = input(true, { transform: booleanAttribute });
  /** Another way to the clipboard. When it fails, the text is selected for the reader. */
  readonly copyWith = input<((source: string) => Promise<void>) | null>(null);
  readonly labels = input<Partial<JsyCodeLabels>>({});

  protected readonly copyIcon: JsyIconData = copyIcon;
  protected readonly lineBreak = `\n`;
  protected readonly words = injectLabels("code", CODE_WORDS, this.labels);
  // Another source has not been copied yet.
  private readonly result = linkedSignal<string, "copied" | "manual" | null>({
    source: this.source,
    computation: () => null,
  });
  protected readonly message = computed(() => {
    const result = this.result();
    if (!result) return "";
    return result === "copied" ? this.words().copied(this.caption()) : this.words().manual;
  });
  // Only one piece of text gives an exact selection, with every blank line.
  protected readonly plain = computed(() => this.result() === "manual");
  private readonly showNumbers = computed(() => this.wrapped() && this.numbered());
  protected readonly showLines = computed(() => this.showNumbers() && !this.plain());
  private readonly tokens = computed(() => highlight(this.source(), this.language()));
  protected readonly pieces = computed(() => codePieces(this.tokens()));
  protected readonly lines = computed(() => tokenLines(this.tokens()).map(codePieces));

  private readonly listing = viewChild.required<ElementRef<HTMLElement>>("listing");
  private readonly copyButton = viewChild.required<ElementRef<HTMLButtonElement>>("copyButton");
  private readonly injector = inject(Injector);
  private readonly destroy = inject(DestroyRef);

  constructor() {
    effect((cleanup) => {
      // The advice to copy by hand stays until the source changes.
      if (this.result() !== "copied") return;
      const timer = setTimeout(() => this.result.set(null), 4000);
      cleanup(() => clearTimeout(timer));
    });
  }

  protected async copy() {
    const source = this.source();
    const own = this.copyWith();
    let failed = false;
    try {
      // The clipboard needs HTTPS. A device on the local network often has none.
      await (own ? own(source) : navigator.clipboard.writeText(source));
    } catch {
      failed = true;
    }
    if (this.destroy.destroyed || this.source() !== source) return;
    this.result.set(failed ? "manual" : "copied");
    if (!failed) return;
    afterNextRender(
      () => {
        if (this.result() !== "manual" || !this.select() || own) return;
        if (this.listing().nativeElement.ownerDocument.execCommand("copy"))
          this.result.set("copied");
      },
      { injector: this.injector },
    );
  }

  /** Leaves the reader alone who has gone on to another field or another selection. */
  private select() {
    const code = this.listing().nativeElement;
    const doc = code.ownerDocument;
    const active = doc.activeElement;
    if (active !== this.copyButton().nativeElement && active !== doc.body) return false;
    const selection = doc.getSelection();
    if (!selection || (!selection.isCollapsed && !code.contains(selection.anchorNode)))
      return false;
    // Keep both range endpoints inside the text, clear of the template's comment nodes.
    const text = Array.from(code.childNodes).find((node) => node.nodeType === node.TEXT_NODE);
    if (!text) return false;
    const range = doc.createRange();
    range.selectNodeContents(text);
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  }
}
