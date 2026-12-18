import core from "@24vlh/jsy-css/icons/core.json" with { type: "json" };
import {
  Component,
  computed,
  type ElementRef,
  input,
  model,
  output,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { highlight } from "./code-state";

export interface JsyCodeLabels {
  readonly wrap: string;
  readonly copy: string;
  readonly copyName?: (filename: string) => string;
}

/** Render text literally. The host chooses how to handle a copy request. */
@Component({
  selector: "jsy-code-block",
  imports: [JsyIcon, JsyButton],
  template: `
    <figure class="jsy-code">
      <figcaption class="jsy-code__header">
        <strong>{{ caption() }}</strong>
        <div class="jsy-code__tools">
          <button type="button" jsyButton [attr.aria-pressed]="wrapped()" (click)="toggleWrap()">
            {{ labels().wrap }}
          </button>
          <button #copyButton type="button" jsyButton (click)="copyRequested.emit(source())"
            [attr.aria-label]="labels().copyName?.(caption()) ?? null" [disabled]="!copyAllowed() || !source()">
            <svg [jsyIcon]="copyIcon" context="workstation"></svg>
            {{ labels().copy }}
          </button>
          <output>{{ message() }}</output>
        </div>
      </figcaption>
      <!-- A break opportunity outside code keeps a final newline in a manual browser selection. -->
      <pre class="jsy-code__source" dir="ltr" [class.jsy-code__source--scroll]="!wrapped()"
        [class.jsy-code__source--numbered]="showLines()" [attr.tabindex]="!wrapped() || focusableWhenWrapped() ? 0 : null"
        [attr.aria-label]="caption()"><code #listing>@if (showLines()) {@for (line of lines(); track $index) {<span
          class="jsy-code__line">@for (token of line; track $index) {<span
            [class]="token.tokenClass">{{token.text}}</span>}</span>{{ $last ? "" : lineBreak }}}}@else {<ng-container>{{ source() }}</ng-container>}</code><wbr></pre>
    </figure>
  `,
})
export class JsyCodeBlock {
  protected readonly copyIcon: JsyIconData = core.copy;
  readonly source = input.required<string>();
  readonly caption = input.required<string>();
  readonly labels = input.required<JsyCodeLabels>();
  readonly message = input("");
  readonly copyRequested = output<string>();
  readonly wrapped = model(true);
  readonly numbered = input(false);
  readonly focusableWhenWrapped = input(false);
  readonly copyAllowed = input(true);
  protected readonly showLines = computed(() => this.wrapped() && this.numbered());
  protected readonly lineBreak = `\n`;
  protected readonly lines = computed(() => this.source().split(this.lineBreak).map(highlight));
  private readonly listing = viewChild.required<ElementRef<HTMLElement>>("listing");
  private readonly copyButton = viewChild.required<ElementRef<HTMLButtonElement>>("copyButton");

  /** Use the plain text view for an exact range, including blank lines. */
  selectSource() {
    const code = this.listing().nativeElement;
    const doc = code.ownerDocument;
    if (this.showLines() || !code.isConnected) return;
    if (doc.activeElement !== this.copyButton().nativeElement && doc.activeElement !== doc.body)
      return;
    const selection = doc.getSelection();
    if (!selection || (!selection.isCollapsed && !code.contains(selection.anchorNode))) return;
    // Keep both range endpoints inside the text, clear of the template's comment nodes.
    const text = Array.from(code.childNodes).find((node) => node.nodeType === node.TEXT_NODE);
    if (!text || text.textContent !== this.source()) return;
    const range = doc.createRange();
    range.selectNodeContents(text);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  protected toggleWrap() {
    this.wrapped.update((value) => !value);
  }
}
