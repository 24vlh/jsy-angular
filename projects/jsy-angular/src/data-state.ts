import {
  activityIcon,
  errorIcon,
  globeIcon,
  lockIcon,
  searchIcon,
} from "@24vlh/jsy-css/icons/core.js";
import { isPlatformBrowser, NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  Component,
  computed,
  contentChild,
  type ElementRef,
  effect,
  Injector,
  inject,
  input,
  linkedSignal,
  type OnChanges,
  output,
  PLATFORM_ID,
  type Resource,
  type Signal,
  signal,
  TemplateRef,
  untracked,
  viewChild,
  type WritableResource,
} from "@angular/core";
import { JsyButton } from "./button";
import { JsyConnection } from "./connection";
import { dataState, type JsyDataState } from "./data-state-rules";
import { JsyIcon, type JsyIconData } from "./icon";
import { injectLabels, type JsyStateLabels } from "./labels";

export interface JsyStateMessage {
  readonly title?: string;
  readonly message?: string;
  /** The words on the button. Null shows none. */
  readonly action?: string | null;
  readonly icon?: JsyIconData;
}

export interface JsyResourceStateOptions<Value> {
  /** By default an empty list and a missing value count as empty. */
  readonly empty?: (value: Value) => boolean;
  /** True while a search or filter is set. An empty answer then means "no match". */
  readonly filtered?: () => boolean;
  /** What the value is about, such as the ID of a record. The last value goes when this changes. */
  readonly subject?: () => unknown;
  /** True when the server refused, for example after HTTP 403. */
  readonly refused?: (error: unknown) => boolean;
}

export interface JsyResourceState<Value> {
  readonly state: Signal<JsyDataState>;
  /** The last value, also while a new one loads or after a failure. */
  readonly value: Signal<Value | undefined>;
}

const statusOf = (error: unknown) =>
  (error as { status?: unknown; cause?: { status?: unknown } } | null)?.status ??
  (error as { cause?: { status?: unknown } } | null)?.cause?.status;

/**
 * Turns resource(), rxResource() or httpResource() into one state for jsy-state.
 * A load that failed runs again when the connection comes back.
 */
export function resourceState<Value>(
  resource: Resource<Value>,
  options: JsyResourceStateOptions<NonNullable<Value>> = {},
): JsyResourceState<Value> {
  const connection = inject(JsyConnection);
  const current = computed(() => ({
    subject: options.subject?.(),
    kept: resource.hasValue() ? { value: resource.value() } : null,
  }));
  const last = linkedSignal<ReturnType<typeof current>, { value: Value } | null>({
    source: current,
    computation: ({ subject, kept }, previous) =>
      kept ?? (previous && Object.is(previous.source.subject, subject) ? previous.value : null),
  });
  const empty = (value: Value | undefined) => {
    if (value === undefined || value === null) return true;
    return options.empty ? options.empty(value) : Array.isArray(value) && !value.length;
  };
  let lost = false;
  effect(() => {
    const online = connection.online();
    const back = online && lost;
    lost = !online;
    if (!back || untracked(resource.status) !== "error") return;
    untracked(() => (resource as Partial<WritableResource<Value>>).reload?.());
  });
  return {
    value: computed(() => last()?.value),
    state: computed(() => {
      const kept = last();
      const status = resource.status();
      const error = resource.error();
      const refused = options.refused ?? ((e: unknown) => [401, 403].includes(Number(statusOf(e))));
      return dataState({
        loading: status === "loading" || status === "reloading",
        failed: status === "error",
        refused: status === "error" && refused(error),
        known: kept !== null && !empty(kept.value),
        empty: empty(kept?.value),
        filtered: options.filtered?.(),
        online: connection.online(),
      });
    }),
  };
}

/**
 * One area for everything that can happen to data. Put the content into an ng-template.
 * It appears with the first data and stays while new data loads or when loading fails.
 */
@Component({
  selector: "jsy-state",
  imports: [JsyButton, JsyIcon, NgTemplateOutlet],
  template: `
    <output class="jsy-sr-only">{{ spoken() }}</output>
    <div #area class="jsy-state" tabindex="-1" [attr.data-jsy-state]="state()"
      [attr.aria-busy]="state() === 'loading' || state() === 'refreshing'"
      [style.--jsy-state-height]="height()">
      @if (state() === "loading") {
        <div class="jsy-state__wait" data-jsy-for="loading">
          @if (late()) {
            <span aria-hidden="true" class="jsy-skeleton jsy-skeleton--pulse"
              [class.jsy-skeleton--rows]="skeleton() === 'rows'" [class.jsy-skeleton--table]="skeleton() === 'table'"
              [class.jsy-skeleton--card]="skeleton() === 'card'" [class.jsy-skeleton--article]="skeleton() === 'article'"
              [style.--jsy-skeleton-count]="count()"></span>
          }
        </div>
      }
      @if (state() === "stale") {
        <div class="jsy-notice jsy-notice--warning jsy-notice--row" data-jsy-for="stale">
          <div class="jsy-notice__content">
            <strong class="jsy-notice__title">{{ message().title }}</strong>
            @if (message().message; as detail) { <p class="jsy-notice__message">{{ detail }}</p> }
            @if (message().action; as action) {
              <div class="jsy-notice__actions">
                <button jsyButton type="button" (click)="act()">{{ action }}</button>
              </div>
            }
          </div>
        </div>
      }
      @if (readable()) {
        <div data-jsy-for="ready refreshing stale"><ng-container [ngTemplateOutlet]="content()"/></div>
      } @else if (state() !== "loading") {
        <div class="jsy-state__message" [attr.data-jsy-for]="state()">
          <span class="jsy-state__sign" [class.jsy-state__sign--negative]="state() === 'failed'"
            [class.jsy-state__sign--warning]="state() === 'offline'"><svg [jsyIcon]="message().icon"></svg></span>
          <h3 [attr.aria-level]="headingLevel()">{{ message().title }}</h3>
          @if (message().message; as detail) { <p>{{ detail }}</p> }
          <div class="jsy-state__actions">
            @if (message().action; as action) {
              <button jsyButton type="button" [variant]="state() === 'failed' ? 'primary' : 'default'"
                (click)="act()">{{ action }}</button>
            }
            <ng-content select="[jsyStateActions]"/>
          </div>
        </div>
      }
    </div>
  `,
})
export class JsyState implements OnChanges {
  readonly state = input.required<JsyDataState>();
  /** The shape of what is coming. */
  readonly skeleton = input<"rows" | "table" | "card" | "article">("rows");
  readonly count = input(3);
  /** The usual height, such as "13rem", so the page does not jump. */
  readonly height = input<string | null>(null);
  /** Milliseconds before the skeleton appears. A fast answer needs none. */
  readonly delay = input(200);
  readonly headingLevel = input(3);
  /** Words for this place, by state. They say what is missing and what to do. */
  readonly messages = input<Partial<Record<JsyDataState, JsyStateMessage>>>({});
  readonly labels = input<Partial<JsyStateLabels>>({});
  /** The button was pressed. The state says which one. */
  readonly actionRequested = output<JsyDataState>();

  protected readonly content = contentChild.required(TemplateRef);
  private readonly area = viewChild<ElementRef<HTMLElement>>("area");
  private readonly injector = inject(Injector);
  private readonly words = injectLabels(
    "state",
    {
      loading: "Loading",
      refreshing: "Loading again",
      ready: "Loaded",
      stale: "This may be out of date",
      staleDetail: "The last refresh did not get through.",
      empty: "Nothing here yet",
      noMatch: "No match",
      failed: "This did not load",
      failedDetail: "Your entries and filters are still set.",
      offline: "You are offline",
      offlineDetail: "This loads as soon as the connection is back.",
      noAccess: "You cannot open this",
      retry: "Try again",
    },
    this.labels,
  );
  protected readonly late = signal(!isPlatformBrowser(inject(PLATFORM_ID)));
  protected readonly readable = computed(() =>
    ["ready", "refreshing", "stale"].includes(this.state()),
  );
  protected readonly message = computed(() => {
    const words = this.words();
    const state = this.state();
    const usual: Record<
      JsyDataState,
      Required<Omit<JsyStateMessage, "message">> & { message: string }
    > = {
      loading: { title: words.loading, message: "", action: null, icon: activityIcon },
      refreshing: { title: words.refreshing, message: "", action: null, icon: activityIcon },
      ready: { title: words.ready, message: "", action: null, icon: activityIcon },
      stale: {
        title: words.stale,
        message: words.staleDetail,
        action: words.retry,
        icon: activityIcon,
      },
      empty: { title: words.empty, message: "", action: null, icon: activityIcon },
      "no-match": { title: words.noMatch, message: "", action: null, icon: searchIcon },
      failed: {
        title: words.failed,
        message: words.failedDetail,
        action: words.retry,
        icon: errorIcon,
      },
      offline: {
        title: words.offline,
        message: words.offlineDetail,
        action: words.retry,
        icon: globeIcon,
      },
      "no-access": { title: words.noAccess, message: "", action: null, icon: lockIcon },
    };
    return { ...usual[state], ...this.messages()[state] };
  });
  private readonly seen = linkedSignal<JsyDataState, boolean>({
    source: this.state,
    computation: (_, previous) => previous !== undefined,
  });
  // The first content of a page is read in its place. Only a change is news.
  protected readonly spoken = computed(() => {
    const state = this.state();
    if (state === "loading") return this.late() ? this.message().title : "";
    return this.seen() ? this.message().title : "";
  });

  constructor() {
    if (this.late()) return;
    effect((cleanup) => {
      this.late.set(false);
      if (this.state() !== "loading") return;
      const timer = setTimeout(() => this.late.set(true), this.delay());
      cleanup(() => clearTimeout(timer));
    });
  }

  ngOnChanges() {
    const area = this.area()?.nativeElement;
    const before = area?.ownerDocument.activeElement;
    if (!area || !before || before === area || !area.contains(before)) return;
    // The reader was in content that this change may remove. The area keeps their place.
    afterNextRender(
      () => {
        if (!before.isConnected && area.ownerDocument.activeElement === area.ownerDocument.body)
          area.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  protected act() {
    const state = this.state();
    // The pressed button is about to go, so the area keeps the place of the reader.
    this.area()?.nativeElement.focus({ preventScroll: true });
    this.actionRequested.emit(state);
  }
}
