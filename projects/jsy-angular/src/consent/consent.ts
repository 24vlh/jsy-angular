import {
  afterNextRender,
  computed,
  DestroyRef,
  Directive,
  ElementRef,
  type EnvironmentProviders,
  effect,
  Injectable,
  InjectionToken,
  inject,
  input,
  isDevMode,
  makeEnvironmentProviders,
  signal,
  TemplateRef,
  untracked,
  ViewContainerRef,
} from "@angular/core";
import { JSY_STORE, writeChange } from "../store";
import {
  answerAlso,
  answerWith,
  type ConsentTerms,
  type JsyConsentAnswer,
  openPurposes,
  readAnswer,
  sameAnswer,
} from "./consent-state";

export interface JsyConsentPurpose {
  readonly id: string;
  /** One or two words, such as "Films". */
  readonly label: string;
  /** Who gets what and for how long. */
  readonly detail?: string;
}

export interface JsyConsentOptions {
  /** What needs a permission. A function may read signals, so another language appears at once. */
  readonly purposes: readonly JsyConsentPurpose[] | (() => readonly JsyConsentPurpose[]);
  /** Raise it when a purpose gets another meaning. Earlier answers then no longer count. */
  readonly version?: number;
  /** Ask again after this many days. */
  readonly days?: number;
  /** Name of the entry in the store. */
  readonly key?: string;
}

const OPTIONS = new InjectionToken<JsyConsentOptions>("JSY consent");

/** Name everything that sends something about the reader to others or counts visits. */
export function provideJsyConsent(options: JsyConsentOptions): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: OPTIONS, useValue: options }]);
}

/** The answer of the reader. Without an answer nothing is allowed. */
@Injectable({ providedIn: "root" })
export class JsyConsent {
  private readonly options = inject(OPTIONS);
  private readonly store = inject(JSY_STORE);
  private readonly key = this.options.key ?? "jsy-consent";
  readonly purposes = computed(() => {
    const { purposes } = this.options;
    return typeof purposes === "function" ? purposes() : purposes;
  });
  private readonly terms = computed<ConsentTerms>(() => ({
    purposes: this.purposes().map(({ id }) => id),
    version: this.options.version ?? 1,
    days: this.options.days,
  }));
  // The server cannot know the answer. The page starts the same way in both places and then reads it.
  private readonly read = signal(false);
  private readonly stored = signal<JsyConsentAnswer | null>(null, { equal: sameAnswer });
  private readonly reopened = signal(false);
  private readonly openers = new Set<HTMLElement>();
  private opener: HTMLElement | null = null;

  /** True in the browser, once the store was read. */
  readonly known = this.read.asReadonly();
  readonly answer = this.stored.asReadonly();
  /** True when every purpose has an answer. */
  readonly settled = computed(() => !openPurposes(this.terms().purposes, this.stored()).length);
  /** True while the question has to be on the page. */
  readonly asking = computed(() => this.read() && (this.reopened() || !this.settled()));
  /** True after someone opened the question again. */
  readonly changing = this.reopened.asReadonly();

  constructor() {
    const load = () => {
      this.stored.set(readAnswer(this.store.read(this.key), untracked(this.terms), Date.now()));
    };
    afterNextRender(() => {
      load();
      this.read.set(true);
    });
    const stop = this.store.watch?.(this.key, load);
    if (stop) inject(DestroyRef).onDestroy(stop);
  }

  /** Reads signals, so a template or an effect follows the answer. */
  allows(purpose: string) {
    if (isDevMode() && !this.terms().purposes.includes(purpose))
      throw new Error(`provideJsyConsent() names no purpose "${purpose}".`);
    return this.read() && !!this.stored()?.allowed.includes(purpose);
  }

  /** Allow these purposes and refuse all others. */
  choose(purposes: Iterable<string>) {
    this.keep((terms) => answerWith(terms, purposes, Date.now()));
    this.reopened.set(false);
  }

  allowAll() {
    this.choose(untracked(this.terms).purposes);
  }

  refuseAll() {
    this.choose([]);
  }

  /** Allow one purpose and leave the others as they are. */
  allow(purpose: string) {
    this.keep((terms, last) => answerAlso(terms, last, purpose, Date.now()));
  }

  /** Show the question again with the present answer. */
  reopen(opener: HTMLElement | null = null) {
    this.opener = opener;
    this.reopened.set(true);
  }

  /** Close the question without a change. An open purpose stays open. */
  close() {
    this.reopened.set(false);
  }

  /** @internal Where the keyboard goes on after the question has left. */
  returnTarget() {
    const places = [this.opener, ...this.openers].filter((place) => !!place?.isConnected);
    this.opener = null;
    return places.find((place) => place?.checkVisibility()) ?? null;
  }

  /** @internal */
  offer(opener: HTMLElement) {
    this.openers.add(opener);
    return () => this.openers.delete(opener);
  }

  private keep(give: (terms: ConsentTerms, last: JsyConsentAnswer | null) => JsyConsentAnswer) {
    untracked(() => {
      const answer = give(this.terms(), this.stored());
      this.stored.set(answer);
      writeChange(this.store, this.key, JSON.stringify(answer));
    });
  }
}

/**
 * Start something optional, such as counting visits, as soon as its purpose is allowed.
 * Return a function that stops it and deletes what it stored. It runs when the reader refuses later.
 */
export function whenAllowed(purpose: string, start: () => (() => void) | undefined) {
  const consent = inject(JsyConsent);
  // An answer about another purpose must not start it twice.
  const allowed = computed(() => consent.allows(purpose));
  effect((cleanup) => {
    if (!allowed()) return;
    const stop = untracked(start);
    if (stop) cleanup(stop);
  });
}

/** Opens the question again. Put this button into the footer of every page. */
@Directive({
  selector: "button[jsyConsentOpen]",
  host: { type: "button", "(click)": "consent.reopen(host)" },
})
export class JsyConsentOpen {
  protected readonly consent = inject(JsyConsent);
  protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    inject(DestroyRef).onDestroy(this.consent.offer(this.host));
  }
}

/**
 * Creates its content only while the purpose is allowed and removes it when that ends.
 * "else" shows something in the meantime, but not before the answer is known.
 */
@Directive({ selector: "[jsyIfAllowed]" })
export class JsyIfAllowed {
  readonly purpose = input.required<string>({ alias: "jsyIfAllowed" });
  readonly otherwise = input<TemplateRef<unknown> | null>(null, { alias: "jsyIfAllowedElse" });

  constructor() {
    const consent = inject(JsyConsent);
    const views = inject(ViewContainerRef);
    const content = inject(TemplateRef);
    const shown = computed(() => {
      if (consent.allows(this.purpose())) return content;
      return consent.known() ? this.otherwise() : null;
    });
    effect(() => {
      const template = shown();
      untracked(() => {
        views.clear();
        if (template) views.createEmbeddedView(template);
      });
    });
  }
}
