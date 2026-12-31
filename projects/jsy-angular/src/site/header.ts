import { closeIcon, menuIcon, searchIcon } from "@24vlh/jsy-css/icons/core.js";
import { DOCUMENT, NgTemplateOutlet } from "@angular/common";
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  contentChild,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { Router } from "@angular/router";
import { JsyButton } from "../button";
import { currentMark } from "../current-page";
import { FocusPlace } from "../focus-place";
import { focusShown } from "../focus-shown";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsySiteHeaderLabels } from "../labels";
import { injectLinkFollower, JSY_FOLLOW_LINK } from "../links";
import { restOthers } from "../rest-others";
import { currentEntry, headerAway, type JsySiteSection } from "./header-state";

/**
 * Where a part of your own stands in the header. "tools" is for buttons before the account.
 * The row has little room on a phone, so repeat the account and the main button in "foot".
 */
@Directive({
  selector: "[jsySiteSlot]",
  host: {
    "[class.jsy-masthead__settings]": 'place() === "settings"',
    "[class.jsy-masthead__account]": 'place() === "account"',
    "[class.jsy-masthead__action]": 'place() === "action"',
    "[class.jsy-masthead__foot]": 'place() === "foot"',
  },
})
export class JsySiteSlot {
  readonly place = input.required<"tools" | "settings" | "account" | "action" | "foot">({
    alias: "jsySiteSlot",
  });
}

/** Replaces the search form of the header, for example with jsy-search. */
@Directive({ selector: "ng-template[jsySiteSearch]" })
export class JsySiteSearch {
  /** @internal */
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

/** The start of every page: your name, the sections, a search and the account. */
@Component({
  selector: "header[jsySiteHeader]",
  imports: [JsyButton, JsyIcon, NgTemplateOutlet],
  host: {
    class: "jsy-masthead",
    "[class.jsy-masthead--sticky]": "sticky() || hideOnScroll()",
    "[attr.data-jsy-away]": "hideOnScroll() ? away() : null",
    "(keydown.escape)": "escape($event)",
  },
  template: `
    <div class="jsy-wrap jsy-masthead__bar">
      <ng-content/>
      <div #menu class="jsy-masthead__menu" popover [id]="id + '-menu'" (beforetoggle)="name($event)" (focusin)="rest()" (toggle)="rest()">
        <div class="jsy-masthead__head">
          <span class="jsy-masthead__title" [id]="id + '-title'">{{ words().menu }}</span>
          <button jsyButton type="button" variant="quiet" class="jsy-button--icon" popovertargetaction="hide" autofocus
            [attr.popovertarget]="id + '-menu'" [attr.aria-label]="words().closeMenu"><svg [jsyIcon]="closeIcon"></svg></button>
        </div>
        <nav #links class="jsy-masthead__links" [attr.aria-label]="words().navigation">
          @for (section of sections(); track section.label) {
            @if (section.groups; as groups) {
              <details #entry [attr.name]="id + '-sections'">
                <summary [attr.aria-current]="mark(section.within)">{{ section.label }}</summary>
                <div class="jsy-masthead__panel">
                  <div class="jsy-link-groups">
                    @for (group of groups; track $index) {
                      <div>
                        @if (group.label) { <p class="jsy-link-groups__title">{{ group.label }}</p> }
                        <ul>
                          @for (link of group.links; track link.href) {
                            <li><a [href]="link.href" [attr.aria-current]="mark(link.href)" (click)="visit($event)">
                              @if (link.detail) { <strong>{{ link.label }}</strong><small>{{ link.detail }}</small> }
                              @else { {{ link.label }} }
                            </a></li>
                          }
                        </ul>
                      </div>
                    }
                  </div>
                  @if (section.feature; as feature) {
                    <div class="jsy-masthead__feature" [style.--jsy-media-position]="feature.position">
                      <a [href]="feature.href" (click)="visit($event)">
                        <img alt="" loading="lazy" decoding="async" [src]="feature.picture">
                        <strong>{{ feature.label }}</strong>
                        @if (feature.detail) { <small>{{ feature.detail }}</small> }
                      </a>
                    </div>
                  }
                </div>
              </details>
            } @else {
              <a [href]="section.href" [attr.aria-current]="mark(section.href) ?? mark(section.within)"
                (click)="visit($event)">{{ section.label }}</a>
            }
          }
        </nav>
        <ng-content select="[jsySiteSlot=settings]"/>
        <ng-content select="[jsySiteSlot=foot]"/>
      </div>
      <div class="jsy-masthead__tools">
        @if (searchable()) {
          <button jsyButton type="button" variant="quiet" class="jsy-button--icon" [attr.popovertarget]="id + '-search'"
            [attr.aria-label]="words().search"><svg [jsyIcon]="searchIcon"></svg></button>
        }
        <ng-content select="[jsySiteSlot=tools]"/>
        <ng-content select="[jsySiteSlot=account]"/>
        <ng-content select="[jsySiteSlot=action]"/>
        <button #toggle jsyButton type="button" variant="quiet" class="jsy-button--icon jsy-masthead__toggle"
          [attr.popovertarget]="id + '-menu'" [attr.aria-label]="words().menu"><svg [jsyIcon]="menuIcon"></svg></button>
      </div>
      @if (searchable()) {
        <div #search class="jsy-masthead__search" popover [id]="id + '-search'" (toggle)="arrive($event)">
          @if (custom(); as own) {
            <div class="jsy-cluster">
              <div class="jsy-grow"><ng-container [ngTemplateOutlet]="own.template"/></div>
              <ng-container [ngTemplateOutlet]="cancel"/>
            </div>
          } @else {
            <form role="search" [attr.action]="searchAction()" (submit)="submit($event, query)">
              <button jsyButton type="submit" variant="quiet" class="jsy-button--icon"
                [attr.aria-label]="words().search"><svg [jsyIcon]="searchIcon"></svg></button>
              <input #query class="jsy-text-input" type="search" autocomplete="off" enterkeyhint="search"
                [attr.name]="searchName()" [attr.aria-label]="words().searchField" [attr.placeholder]="words().searchField">
              <ng-container [ngTemplateOutlet]="cancel"/>
            </form>
          }
        </div>
      }
    </div>
    <ng-template #cancel>
      <button jsyButton type="button" variant="quiet" popovertargetaction="hide"
        [attr.popovertarget]="id + '-search'">{{ words().cancel }}</button>
    </ng-template>
  `,
})
export class JsySiteHeader {
  protected readonly closeIcon: JsyIconData = closeIcon;
  protected readonly menuIcon: JsyIconData = menuIcon;
  protected readonly searchIcon: JsyIconData = searchIcon;
  readonly sections = input.required<readonly JsySiteSection[]>();
  /** The page with results. Its search takes over the row. */
  readonly searchAction = input<string | null>(null);
  /** The name of the words in that address. */
  readonly searchName = input("q");
  /** Keep the header in reach while people read. */
  readonly sticky = input(false, { transform: booleanAttribute });
  /** The same, but it makes room on the way down and comes back on the way up. */
  readonly hideOnScroll = input(false, { transform: booleanAttribute });
  readonly labels = input<Partial<JsySiteHeaderLabels>>({});
  readonly searched = output<string>();

  protected readonly words = injectLabels(
    "siteHeader",
    {
      navigation: "Main menu",
      menu: "Menu",
      closeMenu: "Close the menu",
      search: "Search",
      searchField: "Search this site",
      cancel: "Cancel",
    },
    this.labels,
  );
  protected readonly id = uniqueId("site-header");
  protected readonly custom = contentChild(JsySiteSearch);
  protected readonly searchable = computed(() => !!this.custom() || this.searchAction() !== null);
  protected readonly away = signal(false);

  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly follow = injectLinkFollower();
  private readonly followAddress = inject(JSY_FOLLOW_LINK);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly menu = viewChild.required<ElementRef<HTMLElement>>("menu");
  private readonly links = viewChild.required<ElementRef<HTMLElement>>("links");
  private readonly search = viewChild<ElementRef<HTMLElement>>("search");
  private readonly toggle = viewChild.required<unknown, ElementRef<HTMLElement>>("toggle", {
    read: ElementRef,
  });
  private readonly opened = viewChildren<ElementRef<HTMLDetailsElement>>("entry");
  private readonly address = computed(() => {
    this.router.lastSuccessfulNavigation();
    return this.router.url;
  });
  private readonly current = computed(() => currentEntry(this.sections(), this.address()));
  /** Wakes what rests while the menu covers the page. */
  private asleep: (() => void) | null = null;

  constructor() {
    const destroyed = inject(DestroyRef);
    destroyed.onDestroy(() => this.asleep?.());
    afterRenderEffect(() => {
      this.address();
      untracked(() => this.shut());
    });
    afterRenderEffect((cleanup) => {
      const view = this.document.defaultView;
      if (!this.hideOnScroll() || !view) return;
      let place = { top: view.scrollY, away: false };
      const listen = () => {
        place = headerAway(place, view.scrollY, this.host.offsetHeight);
        this.away.set(place.away);
      };
      view.addEventListener("scroll", listen, { passive: true });
      cleanup(() => view.removeEventListener("scroll", listen));
    });
    afterNextRender(() => {
      const leave = ({ target }: Event) => {
        if (!this.covering()) this.closeSections(target as Node);
      };
      this.document.addEventListener("pointerdown", leave);
      this.document.addEventListener("focusin", leave);
      const place = new FocusPlace(this.menu().nativeElement);
      const observer = new ResizeObserver(() => this.fit(place));
      observer.observe(this.host);
      destroyed.onDestroy(() => {
        this.document.removeEventListener("pointerdown", leave);
        this.document.removeEventListener("focusin", leave);
        observer.disconnect();
      });
    });
  }

  protected mark(href: string | undefined) {
    return currentMark(this.current(), href);
  }

  private covering() {
    return this.menu().nativeElement.matches(":popover-open");
  }

  private closeSections(except: Node | null = null) {
    for (const { nativeElement: section } of this.opened())
      if (!except || !section.contains(except)) section.open = false;
  }

  /** Close the menu, an open section and the search. */
  shut() {
    untracked(() => {
      this.closeSections();
      for (const part of [this.menu(), this.search()])
        if (part?.nativeElement.matches(":popover-open")) part.nativeElement.hidePopover();
    });
  }

  protected escape(event: Event) {
    // The menu closes by itself and keeps its sections.
    if (event.defaultPrevented || this.covering()) return;
    const section = this.opened().find(({ nativeElement }) => nativeElement.open)?.nativeElement;
    if (!section?.contains(event.target as Node)) return;
    section.open = false;
    section.querySelector("summary")?.focus();
    event.preventDefault();
  }

  // The names are set before the browser moves the focus, so a screen reader hears them.
  protected name(event: Event) {
    const menu = this.menu().nativeElement;
    if (event.target !== menu) return;
    const names = { role: "dialog", "aria-modal": "true", "aria-labelledby": `${this.id}-title` };
    const open = (event as ToggleEvent).newState === "open";
    for (const [name, value] of Object.entries(names)) {
      if (open) menu.setAttribute(name, value);
      else menu.removeAttribute(name);
    }
    if (open) return;
    // The browser returns the focus to the button, so the button wakes up first.
    this.asleep?.();
    this.asleep = null;
    // After the last link Tab leads out of the page, and the browser returns nothing from there.
    const { activeElement, body } = this.document;
    if (!activeElement || activeElement === body) this.toggle().nativeElement.focus();
  }

  // Everything beside the open menu rests, so Tab and a screen reader stay inside. The focus enters
  // before the browser says that the menu is open, and on a slow computer Tab can come in between.
  protected rest() {
    if (!this.covering() || this.asleep) return;
    this.asleep = restOthers(this.menu().nativeElement);
  }

  // The width of the header decides, also when only the text grows. The focus never gets lost.
  private fit(place: FocusPlace) {
    const roomy = !this.toggle().nativeElement.checkVisibility();
    const inside = !!place.current;
    if (roomy && this.covering()) {
      this.menu().nativeElement.hidePopover();
      if (inside) this.links().nativeElement.querySelector<HTMLElement>("a, summary")?.focus();
    } else if (!roomy && inside && !this.covering()) {
      place.leave();
      this.toggle().nativeElement.focus();
    }
  }

  protected visit(event: MouseEvent) {
    // A press with Ctrl opens another tab and leaves the menu open.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    this.follow(event);
    // A link inside this page closes what covers its target.
    this.shut();
  }

  protected arrive(event: Event) {
    const { newState, target } = event as ToggleEvent;
    if (newState === "open") focusShown((target as HTMLElement).querySelector("input"));
  }

  protected submit(event: Event, field: HTMLInputElement) {
    const query = field.value.trim();
    if (!query) {
      event.preventDefault();
      return;
    }
    this.searched.emit(query);
    const target = new URL((event.target as HTMLFormElement).action);
    if (target.origin !== this.document.location.origin) return;
    const address = `${target.pathname}?${new URLSearchParams({ [this.searchName()]: query })}`;
    if (this.followAddress(address)) event.preventDefault();
    this.shut();
  }
}
