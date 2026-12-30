import { chevronDownIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterRenderEffect,
  Component,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { counted } from "../amounts";
import { JsyButton } from "../button";
import { composes } from "../composing";
import { JsyIcon, type JsyIconData } from "../icon";
import type { JsySearchSelectLabels } from "../labels";
import { Press } from "../press";
import { JsyFieldControl } from "./field";
import { JsyOptionList, type JsySearchSource, OptionSearch } from "./option-list";
import { type JsySearchOption, matchOptions } from "./search-state";

export const SEARCH_WORDS: JsySearchSelectLabels = {
  browse: "Show the list",
  clear: "Clear",
  loading: "Searching",
  count: (count) => (count === 1 ? "1 result" : `${counted(count)} results`),
  none: "No match",
  failed: "The search did not work. Type again to repeat it.",
};

/** The field, its button and the list. One choice and several choices share it. */
@Component({
  selector: "jsy-picker",
  imports: [JsyButton, JsyFieldControl, JsyIcon, JsyOptionList],
  host: { class: "jsy-combobox" },
  template: `
    <input #editor jsyFieldControl class="jsy-text-input" role="combobox" type="text"
      autocomplete="off" spellcheck="false" aria-autocomplete="list" [attr.value]="text() || null"
      [attr.placeholder]="placeholder()" [disabled]="disabled()" [readOnly]="readonly()"
      [required]="required()" [attr.aria-controls]="list.listId()" [attr.aria-expanded]="list.expanded()"
      [attr.aria-activedescendant]="list.activeDescendant()"
      (focus)="arrived()" (click)="press()" (blur)="blurred()" (keydown)="navigate($event)"
      (input)="typed($event)" (compositionend)="list.search(editor.value)">
    <button jsyButton type="button" class="jsy-button--icon" tabindex="-1" aria-haspopup="listbox"
      [disabled]="disabled() || readonly()" [attr.aria-label]="words().browse"
      [attr.aria-expanded]="list.expanded()" [attr.aria-controls]="list.listId()"
      (mousedown)="$event.preventDefault()" (click)="browse()">
      <svg [jsyIcon]="browseIcon"></svg>
    </button>
    <jsy-option-list [list]="list" [label]="label()" [multiple]="multiple()" [note]="note()" [chosen]="chosen()"
      [blocked]="blocked" (picked)="choose($event)"/>
    <span class="jsy-sr-only" role="status">{{ list.announcement() }}</span>
  `,
})
export class JsyPicker {
  protected readonly browseIcon: JsyIconData = chevronDownIcon;
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  /** What the field shows while nobody types. */
  readonly text = input("");
  readonly placeholder = input<string | null>(null);
  readonly chosen = input.required<ReadonlySet<string>>();
  readonly multiple = input(false);
  /** No further option fits. Chosen ones can still be given back. */
  readonly full = input(false);
  /** A line below the options. */
  readonly note = input<string | null>(null);
  readonly options = input.required<readonly JsySearchOption[]>();
  readonly source = input<JsySearchSource | null>(null);
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly required = input(false);
  readonly words = input.required<JsySearchSelectLabels>();
  readonly picked = output<JsySearchOption>();
  readonly left = output<void>();

  private readonly pointer = inject(Press);
  private readonly editor = viewChild.required<ElementRef<HTMLInputElement>>("editor");
  private readonly draft = signal<string | null>(null);
  protected readonly list = new OptionSearch({
    id: this.controlId,
    words: this.words,
    disabled: this.disabled,
    find: (query) => matchOptions(this.options(), query),
    source: this.source,
    present: ({ id }) => !this.multiple() && this.chosen().has(id),
  });
  protected readonly blocked = (option: JsySearchOption) =>
    !!option.disabled || (this.full() && !this.chosen().has(option.id));

  constructor() {
    afterRenderEffect(() => {
      const editor = this.editor().nativeElement;
      const text = this.draft() ?? this.text();
      if (editor.value !== text) editor.value = text;
    });
  }

  focus(options?: FocusOptions) {
    this.editor().nativeElement.focus(options);
  }

  close() {
    this.draft.set(null);
    this.list.close();
  }

  protected typed(event: Event) {
    const text = this.editor().nativeElement.value;
    this.draft.set(text);
    // Keyboards for other scripts send unfinished words first.
    if (!(event as InputEvent).isComposing) this.list.search(text);
  }

  /** Somebody who comes with a press gets the words chosen when it is over. */
  protected arrived() {
    if (!this.pointer.on()) this.editor().nativeElement.select();
  }

  protected blurred() {
    this.left.emit();
    // Where a browser cannot anchor the list, it stands in the page and pushes the next field down.
    this.pointer.after(() => {
      const editor = this.editor().nativeElement;
      if (editor.ownerDocument.activeElement !== editor) this.close();
    });
  }

  protected press() {
    if (this.list.opened() || this.readonly()) return;
    const editor = this.editor().nativeElement;
    editor.select();
    // After a click into chosen words Safari sets the cursor there, as soon as this event is over.
    setTimeout(() => {
      const here = editor.ownerDocument.activeElement === editor;
      if (here && this.draft() === null) editor.select();
    });
    this.list.search("", "choice");
  }

  protected browse() {
    this.focus();
    if (this.list.opened()) this.close();
    else this.press();
  }

  protected choose(option: JsySearchOption) {
    if (!this.list.ready() || this.blocked(option)) return;
    // Several choices follow each other, and the next word replaces the last one.
    if (this.multiple()) this.editor().nativeElement.select();
    else this.close();
    // Whoever hears the choice can move the focus on.
    this.focus();
    this.picked.emit(option);
  }

  protected navigate(event: KeyboardEvent) {
    if (composes(event) || event.altKey || event.shiftKey || event.metaKey || event.ctrlKey) return;
    const { key } = event;
    const open = this.list.opened();
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      if (this.readonly()) return;
      if (!open) this.list.search("", key === "ArrowDown" ? "Home" : "End");
      else if (this.list.ready()) this.list.step(key);
    } else if (key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    } else if (key === "Enter" && open) {
      event.preventDefault();
      const options = this.list.options();
      const free = options.filter((option) => !this.blocked(option));
      const option = options[this.list.active() ?? -1] ?? (free.length === 1 ? free[0] : null);
      if (option) this.choose(option);
    }
  }
}
