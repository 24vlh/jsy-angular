import { isPlatformBrowser } from "@angular/common";
import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  ElementRef,
  effect,
  inject,
  input,
  linkedSignal,
  numberAttribute,
  output,
  PLATFORM_ID,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { counted } from "../amounts";
import { JsyButton } from "../button";
import { injectLabels, type JsyLoadMoreLabels } from "../labels";

export type JsyLoadMoreState = "ready" | "loading" | "failed";

// Then the list waits for a press, or nobody reaches the end of the page.
const PATIENCE = 2;
const HEADINGS = "h1, h2, h3, h4, h5, h6";

/** The end of a list that has more. It says how much is here and asks for the next entries. */
@Component({
  selector: "jsy-load-more",
  imports: [JsyButton],
  template: `
    <div #end class="jsy-more">
      @if (total(); as all) {
        <p #count class="jsy-more__count" tabindex="-1">{{ words().count(shown(), all) }}</p>
        <progress class="jsy-progress" aria-hidden="true" [value]="shown()" [max]="all"></progress>
      }
      @if (visible()) {
        @if (href(); as address) {
          <a #button jsyButton rel="next" [href]="address" [busy]="state() === 'loading'" (click)="press($event)">{{ caption() }}</a>
        } @else {
          <button #button jsyButton type="button" [busy]="state() === 'loading'" (click)="press($event)">{{ caption() }}</button>
        }
      }
      @if (state() === "failed") { <p class="jsy-text-muted">{{ message() ?? words().failed }}</p> }
      <output class="jsy-sr-only">{{ spoken() }}</output>
    </div>
  `,
})
export class JsyLoadMore {
  /** How many entries the list shows now. */
  readonly shown = input.required({ transform: numberAttribute });
  /** How many there are. Without it "more" says whether the list goes on. */
  readonly total = input<number | null>(null);
  readonly more = input(true, { transform: booleanAttribute });
  readonly state = input<JsyLoadMoreState>("ready");
  /**
   * The element around the entries. The first new one receives focus after a press. Give a
   * function when the entries are not its direct children, such as entries below their days.
   */
  readonly list = input<HTMLElement | (() => readonly Element[]) | null>(null);
  /** Also load near the end of the list. After two times it waits for a press. */
  readonly automatic = input(false, { transform: booleanAttribute });
  /** The address of the longer list. Search engines and new tabs need it. */
  readonly href = input<string | null>(null);
  /** Replaces the words for a failure. */
  readonly message = input<string | null>(null);
  readonly labels = input<Partial<JsyLoadMoreLabels>>({});
  readonly requested = output<void>();

  protected readonly words = injectLabels(
    "loadMore",
    {
      more: "Show more",
      count: (shown, total) => `${counted(shown)} of ${counted(total)}`,
      loading: "Loading more",
      added: (added) => (added === 1 ? "1 more entry" : `${added} more entries`),
      failed: "The next entries did not arrive. The ones above are complete.",
      retry: "Try again",
    },
    this.labels,
  );
  protected readonly waiting = computed(() => {
    const total = this.total();
    return total === null ? this.more() : this.shown() < total;
  });
  // The last button leaves after the focus did. A server has no focus to keep.
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly visible = linkedSignal<boolean, boolean>({
    source: this.waiting,
    computation: (waiting, last) => waiting || (this.browser && !!last?.value),
  });
  protected readonly caption = computed(() =>
    this.state() === "failed" ? this.words().retry : this.words().more,
  );
  protected readonly spoken = signal("");
  private readonly end = viewChild.required<ElementRef<HTMLElement>>("end");
  private readonly count = viewChild<ElementRef<HTMLElement>>("count");
  private readonly button = viewChild<unknown, ElementRef<HTMLElement>>("button", {
    read: ElementRef,
  });
  /** How often the list has loaded by itself since the last press. */
  private readonly loads = signal(0);
  private pressed = false;
  /** Whether more was asked for, by a press or at the end. A list also grows when a filter goes. */
  private asked: "no" | "yes" | "answered" = "no";
  private known: number | null = null;

  constructor() {
    effect(() => {
      const state = this.state();
      const words = this.words();
      if (state === "failed") this.spoken.set(this.message() ?? words.failed);
      else if (state === "loading") this.spoken.set(words.loading);
    });
    afterRenderEffect(() => {
      const shown = this.shown();
      const state = this.state();
      const waiting = this.waiting();
      untracked(() => this.follow(shown, state, waiting));
    });
    afterRenderEffect((cleanup) => {
      // The end of a short list may still be in view after a load, so every length looks again.
      this.shown();
      if (!this.automatic() || !this.waiting() || this.state() !== "ready") return;
      if (this.loads() >= PATIENCE) return;
      const observer = new IntersectionObserver(
        (entries) => {
          // Several reports can come at once. The last one holds.
          if (!entries.at(-1)?.isIntersecting) return;
          observer.disconnect();
          this.loads.update((loads) => loads + 1);
          this.asked = "yes";
          this.requested.emit();
        },
        { rootMargin: "0px 0px 200px" },
      );
      observer.observe(this.end().nativeElement);
      cleanup(() => observer.disconnect());
    });
  }

  private follow(shown: number, state: JsyLoadMoreState, waiting: boolean) {
    const before = this.known;
    this.known = shown;
    const button = this.button()?.nativeElement;
    const { activeElement, body } = this.end().nativeElement.ownerDocument;
    const held = !!button && activeElement === button;
    const added = before === null ? 0 : shown - before;
    const list = this.list();
    const all = () => (typeof list === "function" ? list() : Array.from(list?.children ?? []));
    // The button is about to leave. Without a number the last entry is the nearest place.
    const rest = () => {
      const count = this.count()?.nativeElement;
      const last = all().at(-1);
      if (count) count.focus();
      else if (last) this.arrive(last as HTMLElement);
    };
    if (added > 0) {
      const entries = all().slice(before ?? 0, shown);
      if (this.asked !== "no") {
        for (const entry of entries) entry.classList.add("jsy-more-entry");
        this.spoken.set(this.words().added(added));
        this.asked = "answered";
      }
      // A reader who moved on while the entries were on their way keeps their place.
      if (this.pressed ? held || activeElement === body : held && !waiting) {
        if (entries[0]) this.arrive(entries[0] as HTMLElement);
        else if (!waiting) rest();
      }
    } else if (held && !waiting) rest();
    if (state === "ready") this.pressed = false;
    // Entries can arrive in parts, and also after the state says that it is ready again.
    const over = state === "ready" ? this.asked === "answered" : state === "failed";
    if (over || !waiting) this.asked = "no";
    this.visible.set(waiting);
  }

  // Reading goes on at the first new entry, not at the button far below it.
  private arrive(entry: HTMLElement) {
    const start = entry.matches("a[href], button")
      ? entry
      : (entry.querySelector<HTMLElement>(`${HEADINGS}, a[href], button`) ?? entry);
    const target = start.matches(HEADINGS)
      ? (start.querySelector<HTMLElement>("a[href], button") ?? start)
      : start;
    if (!target.matches("a[href], button") && !target.hasAttribute("tabindex"))
      target.tabIndex = -1;
    target.focus();
  }

  protected press(event: MouseEvent) {
    // A press with Ctrl opens the longer list in a new tab.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    this.pressed = true;
    this.asked = "yes";
    this.loads.set(0);
    this.requested.emit();
  }
}
