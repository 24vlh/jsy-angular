import { DOCUMENT, isPlatformBrowser } from "@angular/common";
import {
  Component,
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
  makeEnvironmentProviders,
  PLATFORM_ID,
  provideEnvironmentInitializer,
  Renderer2,
  signal,
} from "@angular/core";
import {
  type ActivatedRouteSnapshot,
  type Event,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
  RouterOutlet,
  type ViewTransitionsFeatureOptions,
} from "@angular/router";
import { injectLabels, type JsyNavigationLabels } from "../labels";
import { JSY_FOLLOW_LINK } from "../links";
import { SafariFocus } from "../safari-focus";

export interface JsyNavigationOptions {
  /** What receives focus on a new page. Without it or without a match, the main heading does. */
  readonly focus?: string;
}

const OPTIONS = new InjectionToken<JsyNavigationOptions>("JSY navigation");

const pathOf = (address: string) => address.split(/[?#]/, 1)[0];

/** Follows the router: what is loading, where people came from and where they return to. */
@Injectable({ providedIn: "root" })
export class JsyNavigation {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly options = inject(OPTIONS, { optional: true });
  private readonly loading = signal(false);
  private readonly said = signal("");
  /** The link that people used, by the page they left. */
  private readonly used = new Map<string, { readonly href: string; readonly place: number }>();
  private returning = false;
  private started = false;

  readonly pending = this.loading.asReadonly();
  /** The title of the page that just opened, for a screen reader. */
  readonly announcement = this.said.asReadonly();

  constructor() {
    inject(SafariFocus);
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const events = this.router.events.subscribe((event) => this.follow(event));
    inject(DestroyRef).onDestroy(() => events.unsubscribe());
  }

  private follow(event: Event) {
    if (event instanceof NavigationStart) {
      this.loading.set(true);
      this.returning = event.navigationTrigger === "popstate";
      const link = this.document.activeElement?.closest<HTMLAnchorElement>("a[href]");
      const href = link?.getAttribute("href");
      if (link && href && !this.returning)
        this.used.set(this.router.url, { href, place: this.linksTo(href).indexOf(link) });
      return;
    }
    const ended = event instanceof NavigationEnd;
    if (
      !ended &&
      !(event instanceof NavigationCancel) &&
      !(event instanceof NavigationError) &&
      !(event instanceof NavigationSkipped)
    )
      return;
    this.loading.set(false);
    if (!ended) return;
    const address = event.urlAfterRedirects;
    const previous = this.last;
    this.last = address;
    // The first page keeps the start of the document. A filter or a jump within a page is not a new one.
    if (!this.started) {
      this.started = true;
      return;
    }
    if (pathOf(address) === pathOf(previous) || address.includes("#")) return;
    // The page draws first. Then its title and its content exist.
    requestAnimationFrame(() => {
      if (this.last !== address) return;
      this.said.set(this.document.title);
      this.arrive(address);
    });
  }
  private last = "";

  private linksTo(href: string) {
    const links = this.document.querySelectorAll<HTMLAnchorElement>("a[href]");
    return Array.from(links).filter((link) => link.getAttribute("href") === href);
  }

  private arrive(address: string) {
    const { document } = this;
    // A dialog or a field on the new page may have taken focus already.
    const { activeElement, body } = document;
    if (activeElement && activeElement !== body && activeElement.closest("dialog[open], main"))
      return;
    const used = this.returning ? this.used.get(address) : undefined;
    if (used) {
      const links = this.linksTo(used.href);
      for (const link of [links[used.place], ...links]) {
        // The router restores the place on the page. Focus must not scroll it away.
        link?.focus({ preventScroll: true });
        // The page may have changed, and a link in a closed menu takes no focus.
        if (link && document.activeElement === link) return;
      }
    }
    const target = [this.options?.focus, "main h1", "h1", "main"]
      .map((place) => (place ? document.querySelector<HTMLElement>(place) : null))
      .find(Boolean);
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
}

/** Let every link of the library use the router, move focus on a new page and return to the same link. */
export function provideJsyNavigation(options: JsyNavigationOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: OPTIONS, useValue: options },
    {
      provide: JSY_FOLLOW_LINK,
      useFactory: () => {
        const router = inject(Router);
        return (address: string) => {
          void router.navigateByUrl(address);
          return true;
        };
      },
    },
    provideEnvironmentInitializer(() => {
      inject(JsyNavigation);
    }),
  ]);
}

/** A thin bar that appears when the next page takes a moment. Put it once at the top of the app. */
@Component({
  selector: "jsy-route-progress",
  template: `
    @if (visible()) { <progress class="jsy-progress" [attr.aria-label]="words().loading"></progress> }
    <span class="jsy-sr-only" role="status">{{ navigation.announcement() }}</span>
  `,
})
export class JsyRouteProgress {
  /** Milliseconds before the bar appears. A fast page shows none. */
  readonly delay = input(200);
  readonly labels = input<Partial<JsyNavigationLabels>>({});
  protected readonly words = injectLabels(
    "navigation",
    { loading: "Loading the page" },
    this.labels,
  );
  protected readonly navigation = inject(JsyNavigation);
  private readonly late = signal(false);
  protected readonly visible = computed(() => this.navigation.pending() && this.late());

  constructor() {
    effect((cleanup) => {
      this.late.set(false);
      if (!this.navigation.pending()) return;
      const timer = setTimeout(() => this.late.set(true), this.delay());
      cleanup(() => clearTimeout(timer));
    });
  }
}

/**
 * Lets each page of an outlet arrive by itself. Without it the browser moves a picture of the whole
 * window, and a picture takes no press.
 */
@Directive({ selector: "router-outlet[jsyPages]" })
export class JsyPages {
  constructor() {
    const outlet = inject(RouterOutlet);
    const place = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);
    // The router puts a page right behind its outlet and speaks before the browser draws it.
    const mark = () => renderer.addClass(place.nextElementSibling, "jsy-motion-view");
    outlet.activateEvents.subscribe(mark);
    outlet.attachEvents.subscribe(mark);
  }
}

/**
 * The movement from page to page, for withViewTransitions(jsyViewTransitions). Write jsyPages on the
 * outlet too. The first page stands still, and so does a change within one page and every change for
 * people who asked for less movement.
 */
export const jsyViewTransitions: ViewTransitionsFeatureOptions = {
  skipInitialTransition: true,
  onViewTransitionCreated({ transition, from, to }) {
    const { body, defaultView } = inject(DOCUMENT);
    const calm =
      body.dataset["jsyMotion"] === "reduce" ||
      defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || addressOf(from) === addressOf(to)) transition.skipTransition();
  },
};

function addressOf(route: ActivatedRouteSnapshot): string {
  const own = route.url.map((part) => part.path).join("/");
  return [own, ...route.children.map(addressOf)].join("/");
}
