import { JsyIcon, provideJsyPreferences } from "@24vlh/jsy-angular";
import { provideJsyConsent } from "@24vlh/jsy-angular/consent";
import {
  JsyPages,
  JsyRouteProgress,
  jsyViewTransitions,
  provideJsyNavigation,
} from "@24vlh/jsy-angular/site";
import core from "@24vlh/jsy-css/icons/core.json";
import { ViewportScroller } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import {
  provideRouter,
  Router,
  RouterLink,
  RouterOutlet,
  type Routes,
  withInMemoryScrolling,
  withViewTransitions,
} from "@angular/router";
import { pages, sections } from "./catalogue";
import { Display } from "./display";
import { GuideSearch } from "./search";

const routes: Routes = [
  ...pages.map(({ path, label, component }) => ({
    path,
    component,
    title: `${label} · JSY Angular`,
  })),
  { path: "", pathMatch: "full", redirectTo: "start" },
  { path: "**", redirectTo: "start" },
];

@Component({
  selector: "guide-app",
  imports: [JsyIcon, JsyPages, JsyRouteProgress, RouterLink, RouterOutlet, Display, GuideSearch],
  templateUrl: "./app.html",
  host: {
    "(document:keydown)": "shortcut($event)",
    "(document:focusin)": "dismissOutside($event)",
    "(document:pointerdown)": "dismissOutside($event)",
  },
})
class Guide {
  readonly icons = core;
  readonly sections = sections;
  readonly panel = signal<"display" | "navigation" | null>(null);
  readonly searching = signal(false);
  private readonly router = inject(Router);
  private readonly header = viewChild.required<Display, ElementRef<HTMLElement>>(Display, {
    read: ElementRef,
  });
  private readonly sidebar = viewChild.required<ElementRef<HTMLElement>>("sidebar");

  readonly location = computed(() => {
    const path =
      this.router.lastSuccessfulNavigation()?.finalUrl?.root.children.primary?.segments[0]?.path;
    const index = Math.max(
      0,
      pages.findIndex((page) => page.path === path),
    );
    return { current: pages[index], previous: pages[index - 1], next: pages[index + 1] };
  });

  constructor() {
    const scroller = inject(ViewportScroller);
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const header = this.header().nativeElement;
      const height = () => Math.ceil(header.getBoundingClientRect().height);
      scroller.setOffset(() => [0, height() + 8]);
      const measure = () => {
        document.documentElement.style.setProperty("--guide-height", `${height()}px`);
        const trigger = header.querySelector<HTMLElement>('[aria-expanded="true"]');
        if (trigger && !trigger.offsetHeight) this.panel.set(null);
      };
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(header);
      destroy.onDestroy(() => observer.disconnect());
    });

    afterRenderEffect(() => {
      if (!this.router.lastSuccessfulNavigation()) return;
      const sidebar = this.sidebar().nativeElement;
      const link = sidebar.querySelector<HTMLAnchorElement>(
        `a[href="/${this.location().current.path}"]`,
      );
      if (!link) return;
      const group = link.closest("details");
      if (group) group.open = true;
      if (this.panel() === "navigation") link.focus({ preventScroll: true });
      // Move only the independent navigation pane. Leave page history and anchors to the router.
      const bounds = sidebar.getBoundingClientRect();
      const row = link.getBoundingClientRect();
      if (row.top < bounds.top || row.bottom > bounds.bottom) {
        sidebar.scrollTop += row.top - bounds.top - (bounds.height - row.height) / 2;
      }
    });
  }

  dismissOutside(event: Event) {
    const panel = this.panel();
    if (!panel || !(event.target instanceof Element)) return;
    const inside = panel === "display" ? "#options, .guide-display" : "#navigation, .guide-browse";
    if (!event.target.closest(inside)) this.panel.set(null);
  }

  shortcut(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing) return;
    if (event.key !== "Escape" && event.key.toLowerCase() !== "k") return;
    if (document.querySelector(":modal, :popover-open")) return;
    if (event.key === "Escape" && this.panel()) {
      event.preventDefault();
      this.header().nativeElement.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
      this.panel.set(null);
    } else if (
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === "k"
    ) {
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest("input, textarea, select, [role=textbox]"))
      )
        return;
      event.preventDefault();
      this.panel.set(null);
      this.searching.set(true);
    }
  }
}

bootstrapApplication(Guide, {
  providers: [
    provideJsyPreferences({ key: "jsy-angular-guide", defaults: { appearance: "light" } }),
    provideJsyConsent({
      key: "guide-consent",
      purposes: [
        { id: "films", label: "Films", detail: "Harbour Films learns your address." },
        { id: "visits", label: "Counting visits", detail: "For 30 days, without your name." },
      ],
    }),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: "enabled", anchorScrolling: "enabled" }),
      withViewTransitions(jsyViewTransitions),
    ),
    provideJsyNavigation(),
  ],
});
