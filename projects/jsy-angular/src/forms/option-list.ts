import { NgTemplateOutlet } from "@angular/common";
import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from "@angular/core";
import { holdOwnRows } from "../hold-rows";
import type { JsySearchSelectLabels } from "../labels";
import {
  type JsySearchOption,
  type OptionPart,
  optionGroups,
  optionPart,
  optionPartOf,
  orderOptions,
  stepOption,
} from "./search-state";

/** Find options for a query. Stop the request when the signal says so. */
export type JsySearchSource = (
  query: string,
  signal: AbortSignal,
) => readonly JsySearchOption[] | Promise<readonly JsySearchOption[]>;

/** An option that is not in the list yet and that somebody can add to it. */
export interface NewOption extends JsySearchOption {
  readonly fresh?: true;
}

interface Found {
  readonly kind: "closed" | "loading" | "ready" | "failed";
  readonly query: string;
  /** What a server found. Without it the field searches in the list that is already here. */
  readonly options: readonly JsySearchOption[] | null;
  readonly start: ListStart;
}

const CLOSED: Found = { kind: "closed", query: "", options: [], start: null };
const TOP: OptionPart = { from: 0, to: 0 };
/** Where the highlight stands in a list that opens. A pointer needs only the present choice. */
export type ListStart = "Home" | "End" | "choice" | null;

interface Shown {
  readonly found: Found;
  readonly options: readonly NewOption[];
}

interface Field {
  readonly id: () => string;
  readonly words: () => Pick<JsySearchSelectLabels, "loading" | "count" | "none" | "failed">;
  readonly disabled: () => boolean;
  /** Finds options in the list that is already here. That list can arrive and change at any time. */
  readonly find: (query: string) => readonly JsySearchOption[];
  /** Finds options on a server instead. */
  readonly source: () => JsySearchSource | null;
  /** The list opens at this option. */
  readonly present?: (option: JsySearchOption) => boolean;
  /** Changes what was found, also while the next answer is on its way. */
  readonly arrange?: (
    options: readonly JsySearchOption[],
    query: string,
  ) => readonly JsySearchOption[];
}

/** What a field with a list of options knows: what it found, which part is drawn and what Enter takes. */
export class OptionSearch {
  /** Another object with each search and each answer. */
  readonly found = signal(CLOSED);
  private request?: AbortController;
  private pause?: ReturnType<typeof setTimeout>;

  readonly ready = computed(() => this.found().kind === "ready");
  readonly loading = computed(() => this.found().kind === "loading");
  readonly opened = computed(() => this.found().kind !== "closed" && !this.field.disabled());
  readonly options = computed<readonly NewOption[]>(() => {
    const { options, query } = this.found();
    const found = options ?? this.field.find(query);
    return orderOptions(this.field.arrange?.(found, query) ?? found);
  });
  private readonly shown = computed(() => ({ found: this.found(), options: this.options() }));
  /** The place of the option that Enter takes. */
  readonly active = linkedSignal<Shown, number | null>({
    source: this.shown,
    computation: ({ found, options }, previous) => {
      const before = previous?.source;
      if (before?.found !== found || !before.options.length) return this.first(found, options);
      // The list changed while it is open. The mark stays with its option.
      const marked = before.options[previous?.value ?? -1]?.id;
      const place = options.findIndex(({ id }) => id === marked);
      return place < 0 ? null : place;
    },
  });
  private readonly part = linkedSignal<Shown & { readonly place: number | null }, OptionPart>({
    source: () => ({ ...this.shown(), place: this.active() }),
    computation: ({ found, options, place }, previous) => {
      const total = options.length;
      if (previous?.source.found !== found) return optionPart(TOP, place ?? 0, total);
      const same = previous.source.options === options;
      const part = same ? previous.value : optionPartOf(previous.value, total);
      return optionPart(part, place ?? part.from, total);
    },
  });
  readonly total = computed(() => this.options().length);
  readonly expanded = computed(() => this.opened() && this.total() > 0);
  readonly partial = computed(() => {
    const { from, to } = this.part();
    return from > 0 || to < this.total();
  });
  readonly groups = computed(() => optionGroups(this.options(), this.part()));
  readonly listId = computed(() => `${this.field.id()}-options`);
  readonly activeDescendant = computed(() => {
    const place = this.active();
    return place !== null && this.expanded() ? this.optionId(place) : null;
  });
  private readonly state = computed(() => {
    const words = this.field.words();
    switch (this.found().kind) {
      case "loading":
        return words.loading;
      case "failed":
        return words.failed;
      case "ready":
        return this.total() ? null : words.none;
      default:
        return null;
    }
  });
  /** Earlier options stay in view while others load, so only an empty list says so. */
  readonly line = computed(() => (this.total() ? null : this.state()));
  readonly announcement = computed(() => {
    if (!this.opened()) return "";
    const known = this.options().filter(({ fresh }) => !fresh).length;
    return this.state() ?? (known ? this.field.words().count(known) : "");
  });

  /** Create it where a control creates its fields. */
  constructor(private readonly field: Field) {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  optionId(place: number) {
    return `${this.field.id()}-option-${place}`;
  }

  search(query: string, start: ListStart = null) {
    this.stop();
    const source = this.field.source();
    if (!source) return this.found.set({ kind: "ready", query, options: null, start });
    this.found.update(({ options }) => ({ kind: "loading", query, options, start }));
    const request = new AbortController();
    this.request = request;
    // Wait for a short pause in typing. Opening the list asks at once.
    this.pause = setTimeout(
      () => void this.load(source, query, request.signal, start),
      start ? 0 : 150,
    );
  }

  close() {
    this.stop();
    this.found.set(CLOSED);
  }

  step(key: "ArrowDown" | "ArrowUp") {
    const options = this.options();
    const place = stepOption(options, this.active(), key);
    this.active.set(place);
  }

  /** Draws more of a long list when its end or its beginning comes near. True when rows come above. */
  grow({ scrollTop, scrollHeight, clientHeight }: HTMLElement) {
    const { from, to } = this.part();
    const down = to < this.total() && scrollHeight - scrollTop <= 2 * clientHeight;
    if (!down && (!from || scrollTop > clientHeight)) return false;
    this.part.update((part) => optionPart(part, down ? to : from - 1, this.total()));
    return !down;
  }

  private async load(
    source: JsySearchSource,
    query: string,
    signal: AbortSignal,
    start: ListStart,
  ) {
    try {
      const options = await source(query, signal);
      if (!signal.aborted) this.found.set({ kind: "ready", query, options, start });
    } catch {
      if (!signal.aborted) this.found.set({ kind: "failed", query, options: [], start });
    }
  }

  /** The option that is marked when the answer comes. */
  private first({ kind, start }: Found, options: readonly JsySearchOption[]) {
    if (kind !== "ready" || !start) return null;
    const { present } = this.field;
    const choice = present ? options.findIndex(present) : -1;
    if (choice >= 0) return choice;
    return start === "choice" ? null : stepOption(options, null, start);
  }

  private stop() {
    clearTimeout(this.pause);
    this.request?.abort();
    this.request = undefined;
  }
}

/** The open list below the field. The keyboard stays in the field. */
@Component({
  selector: "jsy-option-list",
  imports: [NgTemplateOutlet],
  host: { class: "jsy-combobox__list", hidden: "", "(mousedown)": "$event.preventDefault()" },
  template: `
    <div role="listbox" [id]="list().listId()" [attr.aria-label]="label()" [attr.aria-busy]="list().loading()"
      [attr.aria-multiselectable]="multiple() ? 'true' : null">
      @for (group of list().groups(); track group.name) {
        @if (group.name) {
          <div role="group" [attr.aria-label]="group.name">
            <div class="jsy-combobox__heading" aria-hidden="true">{{ group.name }}</div>
            <ng-container [ngTemplateOutlet]="rows" [ngTemplateOutletContext]="{ $implicit: group.rows }"/>
          </div>
        } @else {
          <ng-container [ngTemplateOutlet]="rows" [ngTemplateOutletContext]="{ $implicit: group.rows }"/>
        }
      }
    </div>
    @if (list().line() ?? note(); as line) {
      <p class="jsy-combobox__status">
        @if (list().loading()) { <span class="jsy-spinner" aria-hidden="true"></span> }
        {{ line }}
      </p>
    }
    <ng-template #rows let-rows>
      <!-- By place, a row would stand for another word when the list changes under a press. -->
      @for (row of rows; track row.option.id) {
        <div role="option" [id]="list().optionId(row.place)" [attr.aria-selected]="chosen().has(row.option.id)"
          [class.jsy-tag-field__new]="row.option.fresh"
          [attr.aria-disabled]="blocked()(row.option) ? 'true' : null"
          [attr.aria-setsize]="list().partial() ? list().total() : null"
          [attr.aria-posinset]="list().partial() ? row.place + 1 : null" (click)="picked.emit(row.option)">
          <span class="jsy-combobox__text">{{ row.option.label }}
            @if (row.option.detail) { <small>{{ row.option.detail }}</small> }
          </span>
        </div>
      }
    </ng-template>
  `,
})
export class JsyOptionList {
  readonly list = input.required<OptionSearch>();
  readonly label = input.required<string>();
  readonly multiple = input(false);
  /** A line below the options. */
  readonly note = input<string | null>(null);
  readonly chosen = input<ReadonlySet<string>>(new Set());
  readonly blocked = input<(option: JsySearchOption) => boolean>(({ disabled }) => !!disabled);
  readonly picked = output<NewOption>();
  /** The first row that somebody sees and its place in the list, while others arrive above it. */
  private kept: { readonly row: Element; readonly place: number } | null = null;
  private marked: Element | null = null;

  constructor() {
    const popup = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const placeOf = (row: Element) =>
      row.getBoundingClientRect().top - popup.getBoundingClientRect().top + popup.scrollTop;
    afterRenderEffect(() => {
      if (!this.list().opened()) {
        if (popup.popover && popup.matches(":popover-open")) popup.hidePopover();
        popup.hidden = true;
        return;
      }
      popup.hidden = false;
      if (CSS.supports("position-area: block-end") && CSS.supports("anchor-scope: --picker")) {
        popup.popover = "manual";
        if (!popup.matches(":popover-open")) popup.showPopover();
      }
    });
    afterRenderEffect(() => {
      this.list().groups();
      const { kept } = this;
      this.kept = null;
      if (kept?.row.isConnected) popup.scrollTop += placeOf(kept.row) - kept.place;
    });
    // A mark in the template would let every key check all rows again.
    afterRenderEffect(() => {
      const list = this.list();
      list.groups();
      const place = list.active();
      const row =
        place === null ? null : popup.querySelector(`#${CSS.escape(list.optionId(place))}`);
      if (row === this.marked) return;
      this.marked?.removeAttribute("data-jsy-active");
      row?.setAttribute("data-jsy-active", "");
      this.marked = row;
    });
    afterRenderEffect(() => {
      const list = this.list();
      list.found();
      if (list.active() === null) popup.scrollTop = 0;
      else this.marked?.scrollIntoView({ block: "nearest" });
    });
    afterRenderEffect((cleanup) => {
      const list = this.list();
      // Rows can come at both ends before the page is drawn, so only a row itself knows its place.
      holdOwnRows(popup);
      const grow = () => {
        if (!list.grow(popup) || this.kept) return;
        const row = Array.from(popup.querySelectorAll("[role=option]")).find(
          (it) => placeOf(it) + it.clientHeight > popup.scrollTop,
        );
        if (row) this.kept = { row, place: placeOf(row) };
      };
      popup.addEventListener("scroll", grow, { passive: true });
      cleanup(() => popup.removeEventListener("scroll", grow));
    });
  }
}
