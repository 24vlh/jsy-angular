import { closeIcon, errorIcon, recoveryIcon, searchIcon } from "@24vlh/jsy-css/icons/core.js";
import { DOCUMENT, isPlatformBrowser, NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectorRef,
  Component,
  computed,
  ElementRef,
  effect,
  Injector,
  inject,
  input,
  linkedSignal,
  model,
  output,
  PLATFORM_ID,
  signal,
  viewChild,
} from "@angular/core";
import { counted } from "../amounts";
import { JsyButton } from "../button";
import { composes } from "../composing";
import { JsyFolded } from "../folded";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsySearchLabels } from "../labels";
import { injectLinkFollower, JSY_FOLLOW_LINK } from "../links";
import { JsyAvatar } from "../person";
import { JSY_STORE } from "../store";
import { JsyMarked } from "./marked";
import { isApple, shortcutAria, shortcutKeys } from "./shortcut-state";
import {
  addRecent,
  groupSuggestions,
  type JsySuggestion,
  type JsySuggestionSource,
  matchSuggestions,
  readRecent,
  type SuggestionRow,
  stepRow,
} from "./suggestion-state";

interface Answer {
  readonly kind: "none" | "waiting" | "ready" | "failed";
  readonly query: string;
  readonly options: readonly JsySuggestion[];
}

const NONE: Answer = { kind: "none", query: "", options: [] };

/** The field and the list that jsy-search and jsy-command-dialog share. */
@Component({
  selector: "form[jsySuggestionForm]",
  imports: [JsyAvatar, JsyButton, JsyIcon, JsyMarked, NgTemplateOutlet],
  host: {
    class: "jsy-search",
    "[class.jsy-search--inline]": 'mode() === "inline"',
    "[attr.action]": "action()",
    "(submit)": "submit($event)",
    "(focusout)": "leave($event)",
  },
  template: `
    <div class="jsy-search__field">
      <svg [jsyIcon]="searchIcon"></svg>
      <label class="jsy-sr-only" [attr.for]="id">{{ label() }}</label>
      <input #editor class="jsy-search__input" role="combobox" type="text" inputmode="search"
        autocomplete="off" autocapitalize="off" spellcheck="false" aria-autocomplete="list"
        [attr.enterkeyhint]="mode() === 'dialog' ? 'go' : 'search'" [id]="id" [attr.name]="name()"
        [attr.value]="value()" [attr.placeholder]="placeholder() || label()"
        [attr.aria-controls]="id + '-list'" [attr.aria-expanded]="expanded()"
        [attr.aria-activedescendant]="activeId()"
        (input)="typed($event)" (compositionend)="take()" (click)="opened.set(true)" (keydown)="navigate($event)">
      @if (value() || folded?.opened()) {
        <button jsyButton type="button" variant="quiet" class="jsy-button--icon jsy-search__clear"
          [attr.aria-label]="folded?.opened() ? words().leave : words().clear" (click)="clear()"><svg [jsyIcon]="closeIcon"></svg></button>
      }
      <ng-content/>
    </div>
    <div #panel class="jsy-search__panel" [hidden]="!expanded()" (mousedown)="$event.preventDefault()">
      <div #area class="jsy-state jsy-search__results" tabindex="-1" [attr.data-jsy-state]="state()"
        [attr.aria-busy]="state() === 'loading' || state() === 'refreshing'">
        @if (state() === "loading") {
          <div class="jsy-state__wait" data-jsy-for="loading">
            <span class="jsy-skeleton jsy-skeleton--rows jsy-skeleton--pulse" aria-hidden="true"></span>
          </div>
        }
        <div #list class="jsy-search__list" role="listbox" data-jsy-for="ready refreshing" [id]="id + '-list'"
          [attr.aria-label]="words().list">
          @for (group of groups(); track group.name) {
            <div [attr.role]="group.name ? 'group' : 'presentation'"
              [attr.aria-labelledby]="group.name ? id + '-group-' + $index : null">
              @if (group.name) {
                <div class="jsy-search__heading" [id]="id + '-group-' + $index">{{ group.name }}
                  @if (mode() === "inline") { <span class="jsy-count">{{ group.total }}</span> }
                </div>
              }
              @for (row of group.rows; track row.key) {
                @if (row.option; as option) {
                  @if (option.href && !option.disabled) {
                    <a class="jsy-search__option" role="option" tabindex="-1" [id]="rowId(row)" [href]="option.href"
                      [attr.aria-selected]="row.key === active()" [attr.aria-keyshortcuts]="aria(option)"
                      (click)="choose($event, option)">
                      <ng-container [ngTemplateOutlet]="entry" [ngTemplateOutletContext]="{ $implicit: option }"/>
                    </a>
                  } @else {
                    <button class="jsy-search__option" role="option" type="button" tabindex="-1" [id]="rowId(row)"
                      [attr.aria-selected]="row.key === active()" [attr.aria-keyshortcuts]="aria(option)"
                      [attr.aria-disabled]="option.disabled ? 'true' : null" (click)="choose($event, option)">
                      <ng-container [ngTemplateOutlet]="entry" [ngTemplateOutletContext]="{ $implicit: option }"/>
                    </button>
                  }
                } @else {
                  <button class="jsy-search__option jsy-search__all" role="option" type="button" tabindex="-1"
                    [id]="rowId(row)" [attr.aria-selected]="row.key === active()" (click)="unfold(group.name, row)">
                    <span class="jsy-search__title">{{ words().all(group.total) }}</span>
                  </button>
                }
              }
            </div>
          }
        </div>
        @if (state() === "no-match") {
          <div class="jsy-state__message" data-jsy-for="no-match" [class.jsy-state__message--row]="mode() !== 'dialog'">
            <span class="jsy-state__sign"><svg [jsyIcon]="searchIcon"></svg></span>
            <strong>{{ words().none(query()) }}</strong>
            <p>{{ words().noneDetail }}</p>
            <div class="jsy-state__actions">
              <ng-content select="[jsySearchHelp]"/>
              @if (action() && mode() === "dialog") {
                <button jsyButton type="submit">{{ words().searchOn(query()) }}</button>
              }
            </div>
          </div>
        }
        @if (answer().kind === "failed") {
          <div class="jsy-state__message jsy-state__message--row" data-jsy-for="failed ready">
            <span class="jsy-state__sign jsy-state__sign--negative"><svg [jsyIcon]="errorIcon"></svg></span>
            <strong>{{ words().failed }}</strong>
            <p>{{ words().failedDetail }}</p>
            <div class="jsy-state__actions">
              <button jsyButton type="button" (click)="retry()">{{ words().retry }}</button>
            </div>
          </div>
        }
      </div>
      <div class="jsy-search__footer" [hidden]="!below()" [class.jsy-search__keys]="below() === 'keys'">
        @if (below() === "amount") { <span aria-hidden="true">{{ amount() }}</span> }
        @else if (below() === "forget") {
          <button jsyButton type="button" variant="quiet" (click)="forget()">{{ words().forget }}</button>
        } @else if (below() === "search") {
          <button jsyButton type="submit" variant="quiet">{{
            state() === "no-match" ? words().searchOn(query()) : words().search(query()) }}</button>
        }
        <span class="jsy-search__keys" aria-hidden="true">
          @if (total()) {
            <kbd class="jsy-key">↑</kbd><kbd class="jsy-key">↓</kbd><span>{{ words().choose }}</span>
            <kbd class="jsy-key">Enter</kbd><span>{{ words().open }}</span>
          }
          @if (mode() === "dialog") { <kbd class="jsy-key">Esc</kbd><span>{{ words().close }}</span> }
        </span>
      </div>
    </div>
    <output class="jsy-sr-only">{{ spoken() }}</output>
    <ng-template #entry let-option>
      @if (option.picture) {
        <span class="jsy-search__picture"><img alt="" loading="lazy" decoding="async" [src]="option.picture"></span>
      } @else if (option.person) { <jsy-avatar size="small" [person]="option.person"/> }
      @else if (option.icon) { <svg [jsyIcon]="option.icon"></svg> }
      <span class="jsy-search__words">
        <span class="jsy-search__title" [jsyMarked]="option.label" [query]="found(option)"></span>
        @if (option.detail) {
          <span class="jsy-search__detail" [jsyMarked]="option.detail" [query]="found(option)"></span>
        }
      </span>
      @if (option.shortcut) {
        <span class="jsy-search__end jsy-keys">
          @for (key of keys(option.shortcut); track $index) { <kbd class="jsy-key">{{ key }}</kbd> }
        </span>
      }
    </ng-template>
  `,
})
export class JsySuggestionForm {
  protected readonly searchIcon: JsyIconData = searchIcon;
  protected readonly closeIcon: JsyIconData = closeIcon;
  protected readonly errorIcon: JsyIconData = errorIcon;

  readonly mode = input<"field" | "inline" | "dialog">("field");
  readonly value = model("");
  readonly label = input.required<string>();
  readonly placeholder = input("");
  readonly name = input("q");
  readonly options = input<readonly JsySuggestion[]>([]);
  readonly source = input<JsySuggestionSource | null>(null);
  readonly action = input<string | null>(null);
  readonly recent = input<string | null>(null);
  readonly limit = input(4);
  readonly delay = input(150);
  readonly labels = input<Partial<JsySearchLabels>>({});
  readonly chosen = output<JsySuggestion>();
  readonly searched = output<string>();

  protected readonly words = injectLabels(
    "search",
    {
      clear: "Clear the search",
      leave: "Clear and close the search",
      list: "Suggestions",
      recent: "Recent searches",
      forget: "Clear recent searches",
      forgotten: "Recent searches cleared",
      loading: "Searching",
      count: (count) => (count === 1 ? "1 result" : `${counted(count)} results`),
      all: (count) => `Show all ${counted(count)}`,
      search: (query) => `All results for “${query}”`,
      searchOn: (query) => `Search everything for “${query}”`,
      none: (query) => `Nothing found for “${query}”`,
      noneDetail: "Try fewer letters or another word.",
      failed: "The search did not answer",
      failedDetail: "Your words are still in the field.",
      retry: "Try again",
      choose: "Choose",
      open: "Open",
      close: "Close",
    },
    this.labels,
  );
  protected readonly id = uniqueId("search");
  /** In the header of a narrow window the whole search opens and closes. */
  protected readonly folded = inject(JsyFolded, { optional: true });
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly changes = inject(ChangeDetectorRef);
  private readonly store = inject(JSY_STORE);
  private readonly follow = injectLinkFollower();
  private readonly followAddress = inject(JSY_FOLLOW_LINK);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly apple = isApple(this.document.defaultView);
  private readonly host = inject<ElementRef<HTMLFormElement>>(ElementRef).nativeElement;
  private readonly editor = viewChild.required<ElementRef<HTMLInputElement>>("editor");
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>("panel");
  private readonly area = viewChild.required<ElementRef<HTMLElement>>("area");
  private readonly list = viewChild.required<ElementRef<HTMLElement>>("list");

  readonly opened = signal(false);
  protected readonly recents = signal<readonly string[]>([]);
  protected readonly answer = signal<Answer>(NONE);
  protected readonly spoken = signal("");
  private readonly attempt = signal(0);
  /** A search that came with the page is no news. */
  private readonly used = signal(false);

  protected readonly query = computed(() => this.value().trim());
  private readonly live = computed(() => this.mode() !== "field" || this.opened());
  private readonly local = computed(() => {
    const query = this.query();
    if (query) return matchSuggestions(this.options(), query);
    const group = this.words().recent;
    const recents = this.recents().map((text) => ({
      id: `recent ${text}`,
      label: text,
      group,
      query: text,
      icon: recoveryIcon,
    }));
    return [...recents, ...this.options()];
  });
  private readonly unfolded = linkedSignal<string, ReadonlySet<string>>({
    source: this.query,
    computation: () => new Set(),
  });
  protected readonly groups = computed(() => {
    const remote = this.query() ? this.answer().options : [];
    return groupSuggestions([...this.local(), ...remote], this.limit(), this.unfolded());
  });
  private readonly rows = computed(() => this.groups().flatMap((group) => group.rows));
  protected readonly total = computed(() =>
    this.groups().reduce((sum, group) => sum + group.total, 0),
  );
  protected readonly state = computed(() => {
    const { kind } = this.answer();
    if (kind === "waiting") return this.total() ? "refreshing" : "loading";
    if (this.total()) return "ready";
    if (kind === "failed") return "failed";
    return this.query() ? "no-match" : "ready";
  });
  protected readonly expanded = computed(() => {
    if (this.mode() !== "field") return true;
    if (!this.opened()) return false;
    return this.query() ? !!this.source() || this.options().length > 0 : this.total() > 0;
  });

  // Enter needs a destination: the page with all results, or else the first entry.
  private readonly eager = computed(() => {
    const mode = this.mode();
    if (mode === "dialog") return true;
    return this.query() !== "" && (mode === "inline" || !this.action());
  });
  protected readonly active = linkedSignal<
    { query: string; rows: readonly SuggestionRow[]; first: string | null },
    string | null
  >({
    source: () => {
      const waiting = this.answer().kind === "waiting";
      const mine = new Set(this.local());
      const row = this.rows().find(
        // An answer to earlier words must not open by itself.
        ({ option }) => option && !option.disabled && (!waiting || mine.has(option)),
      );
      return {
        query: this.query(),
        rows: this.rows(),
        first: this.eager() ? (row?.key ?? null) : null,
      };
    },
    computation: ({ query, rows, first }, last) => {
      const kept = last?.source.query === query && rows.some((row) => row.key === last.value);
      return kept ? last.value : first;
    },
  });
  protected readonly activeId = computed(() => {
    const row = this.rows().find(({ key }) => key === this.active());
    return row && this.expanded() ? this.rowId(row) : null;
  });
  /** How much there is. The line below the list says only this, because the rest stands above it. */
  /** What stands below the list. A phone has no keys, and a line only about them goes with them. */
  protected readonly below = computed(() => {
    if (this.mode() === "dialog") return "amount";
    if (!this.query() && this.recents().length) return "forget";
    if (this.query() && this.action()) return "search";
    return this.total() ? "keys" : null;
  });
  protected readonly amount = computed(() => {
    const state = this.state();
    if (!this.query()) return "";
    if (state === "loading" || state === "refreshing") return this.words().loading;
    return state === "ready" ? this.words().count(this.total()) : "";
  });
  /** Everything that happened, for a screen reader. */
  private readonly status = computed(() => {
    const words = this.words();
    if (this.query() && this.state() === "no-match") return words.none(this.query());
    const failed = this.answer().kind === "failed" ? `${words.failed}. ${words.failedDetail}` : "";
    return [this.amount(), failed].filter(Boolean).join(". ");
  });

  constructor() {
    if (!this.browser) return;
    let known: { source: JsySuggestionSource; query: string; attempt: number } | null = null;
    effect((cleanup) => {
      const query = this.query();
      const source = this.source();
      const attempt = this.attempt();
      const delay = this.delay();
      if (!source || !query) {
        known = null;
        this.answer.set(NONE);
        return;
      }
      if (!this.live()) return;
      if (known?.source === source && known.query === query && known.attempt === attempt) return;
      known = null;
      this.answer.update((last) => ({ ...last, kind: "waiting" }));
      const request = new AbortController();
      const finish = (answer: Answer) => {
        if (request.signal.aborted) return;
        if (answer.kind === "ready") known = { source, query, attempt };
        this.answer.set(answer);
      };
      // Wait for a short pause in typing.
      const pause = setTimeout(async () => {
        try {
          const options: unknown = await source(query, request.signal);
          finish({ kind: "ready", query, options: Array.isArray(options) ? options : [] });
        } catch {
          finish({ kind: "failed", query, options: [] });
        }
      }, delay);
      cleanup(() => {
        clearTimeout(pause);
        request.abort();
      });
    });
    // Say the number once the typing rests, not after every letter.
    effect((cleanup) => {
      const text = this.status();
      this.query();
      if (!this.live() || !this.used()) return;
      this.spoken.set("");
      if (!text) return;
      const timer = setTimeout(() => this.spoken.set(text), 600);
      cleanup(() => clearTimeout(timer));
    });
    afterRenderEffect((cleanup) => {
      const key = this.recent();
      const read = () => this.recents.set(key ? readRecent(this.store.read(key)) : []);
      read();
      if (key) cleanup(this.store.watch?.(key, read) ?? (() => {}));
    });
    let started = false;
    afterRenderEffect(() => {
      const value = this.value();
      const field = this.editor().nativeElement;
      // Someone may have typed before the page from the server came alive.
      if (!started && field.value && !value) {
        this.value.set(field.value);
        this.opened.set(this.document.activeElement === field);
      } else if (field.value !== value) field.value = value;
      started = true;
      this.area().nativeElement.scrollTop = 0;
    });
    afterRenderEffect(() => {
      const open = this.expanded();
      if (this.mode() !== "field") return;
      const panel = this.panel().nativeElement;
      // The top layer keeps the list whole, also inside an area that scrolls.
      if (!CSS.supports("position-area: block-end") || !CSS.supports("anchor-scope: --jsy-search"))
        return;
      if (!panel.popover) panel.popover = "manual";
      if (open !== panel.matches(":popover-open")) panel.togglePopover(open);
    });
    // Outside the template, because every movement would check all entries.
    afterNextRender(() => {
      this.list().nativeElement.addEventListener("pointermove", ({ target }) => {
        if (this.mode() === "field") return;
        const { id } = (target as Element).closest('[role="option"]') ?? {};
        const row = this.rows().find((item) => this.rowId(item) === id);
        if (row && !row.option?.disabled) this.active.set(row.key);
      });
    });
  }

  focus(options?: FocusOptions) {
    this.editor().nativeElement.focus(options);
  }

  select() {
    this.editor().nativeElement.select();
  }

  protected rowId(row: SuggestionRow) {
    return `${this.id}-entry-${row.place}`;
  }

  /** The words that found an entry. Entries of an earlier answer keep their marks. */
  protected found(option: JsySuggestion) {
    const answer = this.answer();
    return answer.options.includes(option) ? answer.query : this.query();
  }

  protected keys(shortcut: string) {
    return shortcutKeys(shortcut, this.apple);
  }

  protected aria(option: JsySuggestion) {
    return option.shortcut ? shortcutAria(option.shortcut, this.apple) : null;
  }

  protected typed(event: Event) {
    // Keyboards for other scripts send unfinished words first.
    if (!(event as InputEvent).isComposing) this.take();
  }

  protected take() {
    this.used.set(true);
    this.opened.set(true);
    this.value.set(this.editor().nativeElement.value);
  }

  protected write(text: string) {
    this.used.set(true);
    this.opened.set(true);
    this.value.set(text);
    this.focus();
  }

  protected clear() {
    this.empty();
    if (this.folded?.leave()) this.opened.set(false);
    else this.write("");
  }

  // At once and not with the next render. The sign of a folded search only shows without words, and
  // the focus goes there.
  private empty() {
    this.value.set("");
    this.editor().nativeElement.value = "";
  }

  protected retry() {
    this.attempt.update((attempt) => attempt + 1);
    this.focus();
  }

  protected forget() {
    const key = this.recent();
    if (key) this.store.write(key, null);
    this.recents.set([]);
    this.spoken.set(this.words().forgotten);
    this.focus();
  }

  protected unfold(name: string, row: SuggestionRow) {
    this.unfolded.update((names) => new Set([...names, name]));
    // Go on at the first entry that is new.
    this.show(this.rows()[row.place]?.key ?? null);
  }

  private show(key: string | null) {
    this.active.set(key);
    afterNextRender(
      () => {
        const id = this.activeId();
        const area = this.area().nativeElement;
        // The first entry also shows the name of its group.
        if (id === null || key === this.rows()[0]?.key) area.scrollTop = 0;
        else this.document.getElementById(id)?.scrollIntoView({ block: "nearest" });
      },
      { injector: this.injector },
    );
  }

  protected choose(event: MouseEvent, option: JsySuggestion) {
    if (option.disabled) return;
    if (option.query !== undefined) return this.write(option.query);
    // A press with Ctrl belongs to the browser and leaves the list open.
    if (option.href && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
    if (option.href) this.follow(event);
    // The words led to this entry, so the field is free for the next search.
    if (this.mode() === "field") this.empty();
    this.opened.set(false);
    this.folded?.leave();
    this.chosen.emit(option);
  }

  protected submit(event: Event) {
    const query = this.query();
    const action = this.action();
    if (!query || !action) event.preventDefault();
    if (!query) return this.focus();
    const key = this.recent();
    if (key) {
      const list = addRecent(readRecent(this.store.read(key)), query);
      this.store.write(key, JSON.stringify(list));
      this.recents.set(list);
    }
    this.opened.set(false);
    this.folded?.close();
    this.searched.emit(query);
    if (!action) return;
    const target = new URL(this.host.action);
    if (target.origin !== this.document.location.origin) return;
    const address = `${target.pathname}?${new URLSearchParams({ [this.name()]: query })}`;
    if (this.followAddress(address)) event.preventDefault();
  }

  protected leave(event: FocusEvent) {
    if (!this.host.contains(event.relatedTarget as Node | null)) this.opened.set(false);
  }

  protected navigate(event: KeyboardEvent) {
    if (composes(event)) return;
    const { key, ctrlKey, metaKey, shiftKey, altKey } = event;
    const mode = this.mode();
    if (
      (key === "ArrowDown" || key === "ArrowUp") &&
      !ctrlKey &&
      !metaKey &&
      !shiftKey &&
      !altKey
    ) {
      event.preventDefault();
      this.opened.set(true);
      const step = key === "ArrowDown" ? 1 : -1;
      this.show(stepRow(this.rows(), this.active(), step, mode !== "dialog"));
    } else if (key === "Enter") {
      // Someone who types fast is ahead of the page. The entry must belong to the words of now.
      this.changes.detectChanges();
      const id = this.activeId();
      const option = id === null ? null : this.document.getElementById(id);
      if (!option) return;
      event.preventDefault();
      option.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          ctrlKey,
          metaKey,
          shiftKey,
          altKey,
        }),
      );
    } else if (key === "Escape" && mode !== "dialog") {
      const open = mode === "field" && this.expanded();
      if (!open && !this.value()) return;
      event.preventDefault();
      event.stopPropagation();
      if (open) return this.opened.set(false);
      this.empty();
      this.folded?.leave();
    }
  }
}
