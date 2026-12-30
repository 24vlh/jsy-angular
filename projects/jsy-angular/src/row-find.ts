import { arrowDownIcon, arrowUpIcon, closeIcon, searchIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  DestroyRef,
  type ElementRef,
  Injector,
  inject,
  input,
  model,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import { counted } from "./amounts";
import { JsyButton } from "./button";
import { composes } from "./composing";
import { JsyIcon, type JsyIconData } from "./icon";
import type { JsyRowFindLabels } from "./labels";
import { Voice } from "./voice";

/** So long nobody types, and the number of matches is worth saying. */
const SETTLED = 500;

export const ROW_FIND_WORDS: JsyRowFindLabels = {
  search: "Search",
  clearSearch: "Clear the search",
  previousMatch: "Previous match",
  nextMatch: "Next match",
  matches: (at, total) => {
    if (!total) return "No match";
    if (at) return `Match ${counted(at)} of ${counted(total)}`;
    return `${counted(total)} ${total === 1 ? "match" : "matches"}`;
  },
};

/**
 * Searches in a long list, because the search of the browser misses every row that is not in the
 * page. The list finds the rows, counts them and goes to the next one.
 */
@Component({
  selector: "jsy-row-find",
  imports: [JsyButton, JsyIcon],
  host: { class: "jsy-cluster", role: "search", "[attr.aria-label]": "words().search" },
  template: `
    <div class="jsy-search__field">
      <svg [jsyIcon]="searchIcon"></svg>
      <input #editor class="jsy-search__input" type="text" inputmode="search" enterkeyhint="search"
        autocomplete="off" autocapitalize="off" spellcheck="false" [attr.aria-label]="words().search"
        [attr.placeholder]="words().search" [value]="query()" (input)="typed($event)" (compositionend)="take()"
        (keydown)="press($event)">
      <button jsyButton type="button" variant="quiet" class="jsy-button--icon jsy-search__clear"
        [attr.aria-label]="words().clearSearch" (click)="clear()"><svg [jsyIcon]="closeIcon"></svg></button>
    </div>
    @if (query().trim()) {
      <button jsyButton type="button" class="jsy-button--icon" [attr.aria-label]="words().previousMatch"
        [softDisabled]="!total()" (click)="go(-1)"><svg [jsyIcon]="arrowUpIcon"></svg></button>
      <button jsyButton type="button" class="jsy-button--icon" [attr.aria-label]="words().nextMatch"
        [softDisabled]="!total()" (click)="go(1)"><svg [jsyIcon]="arrowDownIcon"></svg></button>
      <span>{{ words().matches(at(), total()) }}</span>
    }
  `,
})
export class JsyRowFind {
  protected readonly searchIcon: JsyIconData = searchIcon;
  protected readonly closeIcon: JsyIconData = closeIcon;
  protected readonly arrowUpIcon: JsyIconData = arrowUpIcon;
  protected readonly arrowDownIcon: JsyIconData = arrowDownIcon;
  readonly words = input.required<JsyRowFindLabels>();
  readonly query = model.required<string>();
  /** The place of the current match, from 1. 0 while nobody has gone to one. */
  readonly at = input.required<number>();
  readonly total = input.required<number>();
  /** The words of the current row. The focus stays in the field, so a screen reader hears them. */
  readonly row = input("");
  readonly moved = output<1 | -1>();

  private readonly editor = viewChild.required<ElementRef<HTMLInputElement>>("editor");
  private readonly voice = inject(Voice);
  private readonly injector = inject(Injector);

  constructor() {
    afterNextRender(() => this.voice.ready());
    let timer: ReturnType<typeof setTimeout> | undefined;
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
    // Only a browser has somebody who listens.
    afterRenderEffect(() => {
      const some = !!this.query().trim();
      clearTimeout(timer);
      if (some) timer = setTimeout(() => this.say(), SETTLED);
    });
  }

  focus(options?: FocusOptions) {
    untracked(() => this.editor().nativeElement.focus(options));
  }

  protected typed(event: Event) {
    if (!(event as InputEvent).isComposing) this.take();
  }

  protected take() {
    this.query.set(this.editor().nativeElement.value);
  }

  protected press(event: KeyboardEvent) {
    if (composes(event) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Enter") {
      // The field can stand in a form of the application.
      event.preventDefault();
      // Someone who types fast is ahead of the page, and "total" still counts for the words before.
      // The list knows its matches for the words of now.
      if (this.query().trim()) this.go(event.shiftKey ? -1 : 1);
    } else if (event.key === "Escape" && this.query()) {
      event.preventDefault();
      event.stopPropagation();
      this.query.set("");
    }
  }

  protected clear() {
    this.query.set("");
    this.focus();
  }

  protected go(step: 1 | -1) {
    this.moved.emit(step);
    afterNextRender(() => this.say(), { injector: this.injector });
  }

  private say() {
    const row = this.at() ? this.row() : "";
    this.voice.say([this.words().matches(this.at(), this.total()), row].filter(Boolean).join(". "));
  }
}
