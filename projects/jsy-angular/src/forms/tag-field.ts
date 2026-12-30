import { closeIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  ChangeDetectorRef,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { counted } from "../amounts";
import { composes } from "../composing";
import { JsyIcon, type JsyIconData } from "../icon";
import { injectLabels, type JsyTagFieldLabels } from "../labels";
import { Press } from "../press";
import { JsyField, JsyFieldControl } from "./field";
import type { JsyFieldError } from "./field-state";
import { JsyOptionList, type NewOption, OptionSearch } from "./option-list";
import {
  addTags,
  type JsyTagCheck,
  type LeftTag,
  leftReasons,
  sameTag,
  separates,
  splitTags,
  suggestTags,
} from "./tag-state";
import { JsyValueControl, optionalNumber } from "./value-control";

/** Find known values for the typed words. Stop the request when the signal says so. */
export type JsyTagSource = (
  query: string,
  signal: AbortSignal,
) => readonly string[] | Promise<readonly string[]>;

const quoted = (tags: readonly string[]) => tags.map((tag) => `“${tag}”`).join(", ");

const NOTHING: readonly LeftTag[] = [];

const ENGLISH: JsyTagFieldLabels = {
  loading: "Searching",
  count: (count) => (count === 1 ? "1 suggestion" : `${counted(count)} suggestions`),
  none: "No match",
  failed: "The suggestions did not come. You can still type.",
  chosen: (label) => `${label}, chosen`,
  add: (tag) => `Add “${tag}”`,
  remove: (tag) => `Remove ${tag}`,
  added: (tags) => (tags.length > 3 ? `${tags.length} added.` : `${tags.join(", ")} added.`),
  removed: (tag) => `${tag} removed.`,
  again: (tags) => `${quoted(tags)} ${tags.length === 1 ? "is" : "are"} already there.`,
  refused: (tags, why) => `${quoted(tags)}: ${why}`,
  full: (limit) => `There is room for ${limit}. Remove one to add another.`,
  fewest: (limit) => `Add at least ${limit}.`,
};

/** Several values in one field, typed, pasted or taken from suggestions. The value holds them in their order. */
@Component({
  selector: "jsy-tag-field",
  imports: [JsyField, JsyFieldControl, JsyIcon, JsyOptionList],
  template: `
    <jsy-field [controlId]="controlId()" [label]="label()" [hint]="hint()" [warning]="warning()" [error]="error()"
      [errors]="shown()" [touched]="true" [optional]="optional()" [limit]="maxLength() ?? null">
      <div #box class="jsy-combobox" ngProjectAs="[jsyFieldControl]" (focusout)="leaving($event)">
        <div class="jsy-tag-field" (mousedown)="press($event)">
          @if (tags().length) {
            <ul #list class="jsy-tag-field__tags" [attr.aria-label]="words().chosen(label())" (keydown)="walk($event)">
              @for (tag of tags(); track tag) {
                <li class="jsy-tag-field__tag" [class.jsy-tag-field__tag--again]="again().has(tag)">
                  <span>{{ tag }}</span>
                  @if (!fixed()) {
                    <button type="button" class="jsy-tag-field__remove" tabindex="-1" [attr.aria-label]="words().remove(tag)"
                      (click)="remove(tag, 'Next')"><svg [jsyIcon]="removeIcon"></svg></button>
                  }
                </li>
              }
            </ul>
          }
          <input #editor jsyFieldControl class="jsy-tag-field__input" type="text" autocomplete="off" autocapitalize="off"
            spellcheck="false" enterkeyhint="done" [amount]="tags().length" [attr.placeholder]="tags().length ? null : placeholder()"
            [disabled]="disabled()" [readOnly]="readonly()" [required]="required() && !tags().length"
            [attr.role]="searches() ? 'combobox' : null" [attr.aria-autocomplete]="searches() ? 'list' : null"
            [attr.aria-controls]="searches() ? search.listId() : null" [attr.aria-expanded]="searches() ? search.expanded() : null"
            [attr.aria-activedescendant]="search.activeDescendant()"
            (input)="typed($event)" (compositionend)="suggest()" (click)="suggest('choice')" (paste)="paste($event)"
            (keydown)="navigate($event)">
        </div>
        @if (searches()) {
          <jsy-option-list [list]="search" [label]="label()" (picked)="choose($event)"/>
        }
      </div>
    </jsy-field>
    @if (name(); as name) {
      @for (tag of tags(); track tag) { <input type="hidden" [name]="name" [value]="tag" [disabled]="disabled()"> }
    }
    <span class="jsy-sr-only" role="status">{{ search.announcement() || change() }}</span>
  `,
})
export class JsyTagField extends JsyValueControl {
  protected readonly removeIcon: JsyIconData = closeIcon;
  readonly value = model<readonly string[]>([]);
  /** Known values that the field suggests. Other ones are still possible. */
  readonly options = input<readonly string[]>([]);
  /** Or a function that finds them, for example on a server. */
  readonly source = input<JsyTagSource | null>(null);
  /** Says why a value does not fit. It stays in the field and can be corrected. */
  readonly check = input<JsyTagCheck | null>(null);
  /** The most values that fit. The rule of the same name in Signal Forms sets it too. */
  readonly maxLength = input<number | undefined, unknown>(undefined, { transform: optionalNumber });
  readonly placeholder = input<string | null>(null);
  readonly labels = input<Partial<JsyTagFieldLabels>>({});

  protected readonly words = injectLabels("tagField", ENGLISH, this.labels);
  private readonly pointer = inject(Press);
  private readonly view = inject(ChangeDetectorRef);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>("box");
  private readonly editor = viewChild.required<ElementRef<HTMLInputElement>>("editor");
  private readonly list = viewChild<ElementRef<HTMLElement>>("list");
  private readonly remaining = signal<readonly LeftTag[]>(NOTHING);
  private readonly typing = signal("");
  protected readonly change = signal("");
  protected readonly tags = computed(() => [...new Set(this.value())]);
  protected readonly fixed = computed(() => this.disabled() || this.readonly());
  protected readonly searches = computed(() => !!this.source() || this.options().length > 0);
  /** A value that somebody types a second time shows where it already stands. */
  protected readonly again = computed(() => {
    const left = this.remaining().filter(({ kind }) => kind === "again");
    const words = [...left.map(({ tag }) => tag), this.typing()].filter(Boolean);
    return new Set(this.tags().filter((tag) => words.some((word) => sameTag(word, tag))));
  });
  private readonly reasons = computed(() => {
    const { again, refused, full } = this.words();
    return leftReasons(this.remaining(), { again, refused, full: full(this.maxLength() ?? 0) });
  });
  protected readonly shown = computed<readonly JsyFieldError[]>(() => {
    const reasons = this.reasons();
    if (reasons.length) return reasons.map((message) => ({ message }));
    return this.failing().map((error) => this.named(error));
  });
  protected readonly search = new OptionSearch({
    id: this.controlId,
    words: this.words,
    disabled: this.fixed,
    find: () => asOptions(this.options()),
    source: () => {
      const source = this.source();
      return source && (async (query, signal) => asOptions(await source(query, signal)));
    },
    arrange: (found, query) => {
      const known = found.map(({ id }) => id);
      // What a server found is right as it is. Its search can know more than the letters.
      const fitting = asOptions(suggestTags(known, this.tags(), this.source() ? "" : query));
      const [word] = splitTags(query);
      const added =
        word && ![...known, ...this.tags()].some((tag) => sameTag(tag, word)) && !this.wrong(word);
      const fresh: NewOption = { id: word, label: this.words().add(word), fresh: true };
      return added ? [...fitting, fresh] : fitting;
    },
  });

  focus(options?: FocusOptions) {
    untracked(() => this.editor().nativeElement.focus(options));
  }

  reset() {
    untracked(() => {
      this.restart();
      this.editor().nativeElement.value = "";
      this.explain(NOTHING);
      this.change.set("");
      this.search.close();
    });
  }

  protected override broken() {
    const [count, limit] = [this.tags().length, this.maxLength()];
    if (this.required() && !count) return [{ kind: "required" }];
    return limit !== undefined && count > limit ? [{ kind: "maxLength", maxLength: limit }] : [];
  }

  protected typed(event: Event) {
    const { isComposing, data } = event as InputEvent;
    this.explain(NOTHING);
    this.change.set("");
    // Keyboards for other scripts send unfinished words first.
    if (isComposing) return;
    // Some phones name no key, so the letter itself says that a value ends.
    if (separates(data)) this.add(splitTags(this.editor().nativeElement.value));
    else this.suggest();
  }

  /** A list that opens without a typed word shows everything that is left. */
  protected suggest(start: "Home" | "End" | "choice" | null = null) {
    if (this.fixed() || !this.searches() || (start && this.search.opened())) return;
    const { value } = this.editor().nativeElement;
    this.typing.set(value);
    const limit = this.maxLength();
    const full = limit !== undefined && this.tags().length >= limit;
    if (full || separates(value) || (this.again().size && value)) this.search.close();
    else this.search.search(value, start);
  }

  protected paste(event: ClipboardEvent) {
    const pasted = event.clipboardData?.getData("text") ?? "";
    // One word is an ordinary paste, also into the middle of another one.
    if (this.fixed() || splitTags(pasted).length < 2) return;
    event.preventDefault();
    const { value, selectionStart, selectionEnd } = this.editor().nativeElement;
    const before = value.slice(0, selectionStart ?? value.length);
    this.add(splitTags([before, pasted, value.slice(selectionEnd ?? value.length)].join()));
  }

  protected choose({ id, fresh, disabled }: NewOption) {
    // The next answer is on its way, but the typed word is right in any case.
    if (disabled || !(this.search.ready() || fresh)) return;
    this.focus();
    this.add([id]);
  }

  protected navigate(event: KeyboardEvent) {
    if (composes(event) || event.altKey || event.shiftKey || event.metaKey || event.ctrlKey) return;
    const { key } = event;
    const field = this.editor().nativeElement;
    const [open, active] = [this.search.opened(), this.search.active()];
    if ((key === "ArrowDown" || key === "ArrowUp") && this.searches()) {
      event.preventDefault();
      if (!open) this.suggest(key === "ArrowDown" ? "Home" : "End");
      else if (this.search.ready()) this.search.step(key);
    } else if (key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      this.search.close();
    } else if (key === "Enter" && (active !== null || field.value.trim())) {
      event.preventDefault();
      if (active !== null) this.choose(this.search.options()[active]);
      else this.add(splitTags(field.value));
    } else if (!this.fixed() && !field.selectionStart && !field.selectionEnd) {
      const back = field.matches(":dir(rtl)") ? "ArrowRight" : "ArrowLeft";
      // The first press only goes to the last value. The second one removes it.
      if (key !== back && !(key === "Backspace" && !field.value)) return;
      const last = this.buttons().at(-1);
      if (!last) return;
      event.preventDefault();
      last.focus();
    }
  }

  /** The keys on a value. The arrows walk, Backspace and Delete remove. */
  protected walk(event: KeyboardEvent) {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const { key } = event;
    const buttons = this.buttons();
    const at = buttons.indexOf(event.target as HTMLElement);
    const field = this.editor().nativeElement;
    if (key === "Backspace" || key === "Delete") {
      event.preventDefault();
      this.remove(this.tags()[at], key);
    } else if (key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      const step = (key === "ArrowRight") === field.matches(":dir(rtl)") ? -1 : 1;
      (buttons[Math.max(0, at + step)] ?? field).focus();
    } else if (key === "Home" || key === "End") {
      event.preventDefault();
      (key === "Home" ? buttons[0] : field).focus();
    } else if (key.length === 1 && key !== " ") field.focus();
  }

  protected remove(tag: string, key: "Backspace" | "Delete" | "Next") {
    const at = this.tags().indexOf(tag);
    // Two quick presses can meet a button that the last one has taken away already.
    if (at < 0 || this.fixed()) return;
    const buttons = this.buttons();
    const [next, before] = [buttons[at + 1], buttons[at - 1]];
    // Move the focus first, or it would fall to the page with the button.
    const place = { Backspace: before ?? next, Delete: next, Next: next ?? before }[key];
    (place ?? this.editor().nativeElement).focus();
    this.explain(NOTHING);
    this.change.set(this.words().removed(tag));
    this.keep(this.tags().filter((one) => one !== tag));
  }

  /** A press beside the values also starts typing. */
  protected press(event: MouseEvent) {
    const on = event.target as HTMLElement;
    if (on === this.editor().nativeElement || on.closest("button")) return;
    event.preventDefault();
    this.focus();
  }

  protected leaving(event: FocusEvent) {
    const box = this.box().nativeElement;
    const field = this.editor().nativeElement;
    if (box.contains(event.relatedTarget as Node | null)) {
      if (event.target === field) this.search.close();
      return;
    }
    // Another window is in front. Whoever comes back goes on with the same word.
    if (box.contains(box.ownerDocument.activeElement)) return;
    this.leave();
    // The field can grow with the word, and the press that left it has to meet its button.
    this.pointer.after(() => {
      if (box.contains(box.ownerDocument.activeElement)) return;
      this.search.close();
      // A word that was typed but not confirmed is not lost.
      if (field.value.trim() && !this.fixed()) this.add(splitTags(field.value), true);
    });
  }

  private add(typed: readonly string[], leaving = false) {
    const known = [...this.options(), ...this.search.options().map(({ id }) => id)];
    const { tags, added, left } = addTags(this.tags(), typed, {
      known,
      limit: this.maxLength(),
      check: this.check(),
    });
    // Whoever leaves has nothing to correct in a value that is there already.
    const remaining = leaving ? left.filter(({ kind }) => kind !== "again") : left;
    this.editor().nativeElement.value = remaining.map(({ tag }) => tag).join(", ");
    this.search.close();
    this.explain(remaining);
    this.change.set(added.length ? this.words().added(added) : "");
    if (added.length) this.keep(tags);
  }

  /** The next key can come before the next drawing. It would meet the earlier values, and Enter would send them. */
  private keep(tags: readonly string[]) {
    this.value.set(tags);
    this.view.detectChanges();
  }

  private explain(left: readonly LeftTag[]) {
    this.typing.set("");
    this.remaining.set(left);
    this.unread.set(left.length ? { kind: "tags", message: this.reasons().join(" ") } : null);
  }

  private wrong(tag: string) {
    return !!this.check()?.(tag);
  }

  /** The words of a field count characters. Here they count values. */
  private named(error: JsyFieldError): JsyFieldError {
    if (error.message) return error;
    const { maxLength, minLength } = error as { maxLength?: number; minLength?: number };
    if (error.kind === "maxLength" && maxLength !== undefined)
      return { ...error, message: this.words().full(maxLength) };
    if (error.kind === "minLength" && minLength !== undefined)
      return { ...error, message: this.words().fewest(minLength) };
    return error;
  }

  private buttons() {
    return Array.from(this.list()?.nativeElement.querySelectorAll<HTMLElement>("button") ?? []);
  }
}

const asOptions = (tags: readonly string[]) => tags.map((tag) => ({ id: tag, label: tag }));
