import { isPlatformBrowser } from "@angular/common";
import {
  type AfterViewInit,
  booleanAttribute,
  Component,
  computed,
  Directive,
  ElementRef,
  forwardRef,
  inject,
  input,
  numberAttribute,
  type OnInit,
  PLATFORM_ID,
  type Signal,
} from "@angular/core";
import { injectLinkFollower } from "../links";
import type { LinePiece } from "./markdown-line";
import { largestHeading, type MarkdownBlock, markdownReader } from "./markdown-state";

/** What the parts of a text have to know about the page around it. */
abstract class MarkdownPage {
  /** How far the headings of the text stand below the level that they were written with. */
  abstract readonly lower: Signal<number>;
  abstract readonly newTab: Signal<boolean>;
}

/** The words of one paragraph. Everything becomes an element or a text, and nothing becomes HTML. */
@Component({
  selector: "[jsyMarkdownLine]",
  template: `
    @for (piece of jsyMarkdownLine(); track $index) {
      @switch (piece.kind) {
        @case ("strong") { <strong [jsyMarkdownLine]="piece.content"></strong> }
        @case ("emphasis") { <em [jsyMarkdownLine]="piece.content"></em> }
        @case ("code") { <code>{{ piece.text }}</code> }
        @case ("break") { <br> }
        @case ("picture") { <img [src]="piece.address" [alt]="piece.words" loading="lazy"> }
        @case ("link") {
          <a [href]="piece.address" [attr.target]="page.newTab() ? '_blank' : null" [attr.rel]="page.newTab() ? 'noopener' : null"
            [jsyMarkdownLine]="piece.content" (click)="follow($event)"></a>
        }
        @case ("text") { <ng-container>{{ piece.text }}</ng-container> }
      }
    }
  `,
})
class MarkdownLine {
  readonly jsyMarkdownLine = input.required<readonly LinePiece[]>();
  protected readonly page = inject(MarkdownPage);
  protected readonly follow = injectLinkFollower();
}

/** The paragraphs, lists and headings of a text. */
@Component({
  selector: "[jsyMarkdownBlocks]",
  imports: [MarkdownLine],
  template: `
    @for (block of jsyMarkdownBlocks(); track block) {
      @switch (block.kind) {
        @case ("paragraph") {
          @if (tight()) { <span [jsyMarkdownLine]="block.content"></span> }
          @else { <p [jsyMarkdownLine]="block.content"></p> }
        }
        @case ("heading") {
          @switch (level(block.depth)) {
            @case (1) { <h1 [class]="look(block.depth)" [jsyMarkdownLine]="block.content"></h1> }
            @case (2) { <h2 [class]="look(block.depth)" [jsyMarkdownLine]="block.content"></h2> }
            @case (3) { <h3 [class]="look(block.depth)" [jsyMarkdownLine]="block.content"></h3> }
            @case (4) { <h4 [class]="look(block.depth)" [jsyMarkdownLine]="block.content"></h4> }
            @case (5) { <h5 [class]="look(block.depth)" [jsyMarkdownLine]="block.content"></h5> }
            @default { <h6 [class]="look(block.depth)" [jsyMarkdownLine]="block.content"></h6> }
          }
        }
        @case ("code") { <pre>{{ block.text }}</pre> }
        @case ("quote") { <blockquote [jsyMarkdownBlocks]="block.blocks"></blockquote> }
        @case ("rule") { <hr> }
        @case ("list") {
          @if (block.start === null) {
            <ul>@for (entry of block.entries; track $index) { <li [jsyMarkdownBlocks]="entry" [tight]="!block.loose"></li> }</ul>
          } @else {
            <ol [attr.start]="block.start === 1 ? null : block.start">
              @for (entry of block.entries; track $index) { <li [jsyMarkdownBlocks]="entry" [tight]="!block.loose"></li> }
            </ol>
          }
        }
      }
    }
  `,
})
class MarkdownBlocks {
  readonly jsyMarkdownBlocks = input.required<readonly MarkdownBlock[]>();
  /** The entries of a short list are lines and not paragraphs. */
  readonly tight = input(false);
  private readonly page = inject(MarkdownPage);

  protected level(depth: number) {
    return Math.min(6, Math.max(1, depth + this.page.lower()));
  }

  /** The size follows the text, and the level follows the page around it. */
  protected look(depth: number) {
    return ["jsy-text-title", "jsy-text-heading"][depth - 1] ?? "";
  }
}

/**
 * Fills its element outside the page and puts it in once. A browser looks for changed styles after every part that comes
 * into a page, so a text of 20,000 words took three seconds in WebKit 27 and twelve in WebKit 17.
 */
@Directive({ selector: "[jsyFilledApart]" })
class FilledApart implements OnInit, AfterViewInit {
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private place: Comment | null = null;

  ngOnInit() {
    // What a server has written is already in the page and stays there.
    if (!this.inBrowser || this.host.firstElementChild) return;
    this.place = this.host.ownerDocument.createComment("");
    this.host.replaceWith(this.place);
  }

  ngAfterViewInit() {
    this.place?.replaceWith(this.host);
    this.place = null;
  }
}

/**
 * Shows a text that somebody wrote in Markdown: headings, lists, quotes, code, links and pictures.
 * Everything else stays as it was typed, so a script in the text is a few words and no script.
 */
@Component({
  selector: "jsy-markdown",
  imports: [FilledApart, MarkdownBlocks],
  providers: [{ provide: MarkdownPage, useExisting: forwardRef(() => JsyMarkdown) }],
  template: `<div jsyFilledApart class="jsy-prose" [jsyMarkdownBlocks]="blocks()"></div>`,
})
export class JsyMarkdown implements MarkdownPage {
  readonly text = input.required<string>();
  /** The level of the largest heading in the text, such as 2 below the title of a page. */
  readonly level = input(2, { transform: numberAttribute });
  /** Open links in a tab of their own, for a page that somebody must not lose. */
  readonly newTab = input(false, { transform: booleanAttribute });

  private readonly read = markdownReader();
  protected readonly blocks = computed(() => this.read(this.text()));
  /** @internal */
  readonly lower = computed(() => this.level() - largestHeading(this.blocks()));
}
