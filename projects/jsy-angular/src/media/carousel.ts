import core from "@24vlh/jsy-css/icons/core.json" with { type: "json" };
import { NgTemplateOutlet } from "@angular/common";
import {
  afterRenderEffect,
  Component,
  computed,
  contentChildren,
  Directive,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import { carouselIds, carouselWindow, type JsyCarouselEdge, type JsyCarouselRange } from "./range";

export interface JsyCarouselLabels {
  readonly list: string;
  readonly previous: string;
  readonly next: string;
  readonly position: (range: JsyCarouselRange) => string;
}

@Directive({ selector: "ng-template[jsyCarouselItem]" })
export class JsyCarouselItem {
  readonly id = input.required<string>({ alias: "jsyCarouselItem" });
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

/** A list of independent destinations. The application supplies every card and its stable key. */
@Component({
  selector: "section[jsyCarousel]",
  imports: [JsyIcon, JsyButton, NgTemplateOutlet],
  host: { class: "jsy-carousel" },
  template: `
    <header class="jsy-carousel__header">
      <ng-content select="[jsyCarouselHeading]"/>
      <div #controls class="jsy-carousel__controls" [hidden]="!showControls()">
        <output dir="auto">{{position()}}</output>
        <button jsyButton type="button" [class.jsy-button--icon]="!loadBefore()"
          [attr.aria-label]="loadBefore() || labels().previous" [attr.aria-controls]="trackId()"
          [attr.aria-disabled]="!canMove('before')" (click)="move('before')">
          <svg class="jsy-carousel__arrow" [jsyIcon]="arrowLeftIcon" context="website"></svg>
          {{loadBefore()}}
        </button>
        <button jsyButton type="button" [class.jsy-button--icon]="!loadAfter()"
          [attr.aria-label]="loadAfter() || labels().next" [attr.aria-controls]="trackId()"
          [attr.aria-disabled]="!canMove('after')" (click)="move('after')">
          {{loadAfter()}}
          <svg class="jsy-carousel__arrow" [jsyIcon]="arrowRightIcon" context="website"></svg>
        </button>
      </div>
    </header>
    <ul #track class="jsy-carousel__track" [id]="trackId()" [attr.aria-label]="labels().list"
      [attr.aria-busy]="loading() || null" tabindex="0" (keydown)="navigate($event)" (scroll)="scrolled()">
      @for (item of items(); track item.id()) {
        <li><ng-container [ngTemplateOutlet]="item.template"/></li>
      }
    </ul>
  `,
})
export class JsyCarousel {
  protected readonly arrowLeftIcon: JsyIconData = core.arrowLeft;
  protected readonly arrowRightIcon: JsyIconData = core.arrowRight;
  readonly labels = input.required<JsyCarouselLabels>();
  readonly trackId = input.required<string>();
  readonly activeId = input<string | null>(null);
  readonly before = input<string | null>(null);
  readonly after = input<string | null>(null);
  readonly loading = input(false);
  readonly rangeChanged = output<JsyCarouselRange>();
  readonly moreRequested = output<JsyCarouselEdge>();

  protected readonly items = contentChildren(JsyCarouselItem);
  private readonly ids = computed(() => carouselIds(this.items().map((item) => item.id())));
  private readonly track = viewChild.required<ElementRef<HTMLUListElement>>("track");
  private readonly controls = viewChild.required<ElementRef<HTMLElement>>("controls");
  private readonly visible = signal<JsyCarouselRange>({ first: 0, last: 0, total: 0 });
  private readonly atStart = signal(true);
  private readonly atEnd = signal(true);
  protected readonly position = computed(() =>
    this.visible().total ? this.labels().position(this.visible()) : "",
  );
  protected readonly loadBefore = computed(() => (this.atStart() && this.before()) || null);
  protected readonly loadAfter = computed(() => (this.atEnd() && this.after()) || null);
  protected readonly showControls = computed(
    () => !!(this.before() || this.after() || !this.atStart() || !this.atEnd()),
  );

  private width = 0;
  private cardWidth = 0;
  private anchor: string | null = null;
  private requested: string | null = null;

  constructor() {
    afterRenderEffect((cleanup) => {
      const ids = this.ids();
      const active = this.activeId();
      const track = this.track().nativeElement;
      const resize = new ResizeObserver(() => this.layout());
      resize.observe(track);
      for (const card of track.children) resize.observe(card);
      cleanup(() => resize.disconnect());
      if (!active || !ids.includes(active)) this.requested = null;
      untracked(() => this.layout());
    });
    afterRenderEffect(() => {
      const controls = this.controls().nativeElement;
      if (!this.showControls() && controls.contains(controls.ownerDocument.activeElement))
        this.track().nativeElement.focus({ preventScroll: true });
    });
  }

  protected canMove(edge: JsyCarouselEdge) {
    if (edge === "before") return !this.atStart() || (!!this.before() && !this.loading());
    return !this.atEnd() || (!!this.after() && !this.loading());
  }

  private read() {
    const track = this.track().nativeElement;
    const rect = track.getBoundingClientRect();
    const sign = track.matches(":dir(rtl)") ? -1 : 1;
    const cards = Array.from(track.children, (node) => {
      const item = node.getBoundingClientRect();
      const start = sign === 1 ? item.left - rect.left : rect.right - item.right;
      return {
        start,
        end: start + item.width,
        focused: node.contains(track.ownerDocument.activeElement),
      };
    });
    return { track, sign, width: rect.width, cards, view: carouselWindow(cards, rect.width) };
  }

  // Reconcile only on layout or input changes. Ordinary swipes never snap back to an old request.
  private layout() {
    const { track, sign, width, cards, view } = this.read();
    const ids = this.ids();
    if (ids.length && !view) return;
    const cardWidth = cards.length ? cards[0].end - cards[0].start : 0;
    const resized = width !== this.width || this.cardWidth !== cardWidth;
    const keepEnd =
      resized && this.atEnd() && !this.atStart() && ids.length === this.visible().total;
    this.width = width;
    this.cardWidth = cardWidth;
    const active = this.activeId();
    const focused = cards.findIndex((card) => card.focused);
    const reveal = active && active !== this.requested && ids.includes(active) ? active : null;
    const anchor = keepEnd ? ids.at(-1) : this.anchor;
    const target = cards[focused >= 0 ? focused : ids.indexOf(reveal ?? anchor ?? "")];
    if (reveal) this.requested = reveal;
    if (target && (target.start < -2 || target.end > width + 2)) {
      track.scrollBy({ left: sign * target.start, behavior: "instant" });
      this.measure();
    } else {
      this.update(view);
    }
  }

  // A browser can re-snap and deliver scroll before ResizeObserver. Keep the
  // previous destination until layout has reconciled the new column count.
  protected scrolled() {
    const { view, width, cards } = this.read();
    const cardWidth = cards.length ? cards[0].end - cards[0].start : 0;
    if (width === this.width && cardWidth === this.cardWidth) this.update(view);
  }

  private measure() {
    const { view } = this.read();
    this.update(view);
  }

  private update(view: ReturnType<typeof carouselWindow>) {
    const ids = this.ids();
    if (ids.length && !view) return;
    const next = view?.range ?? { first: 0, last: 0, total: 0 };
    this.anchor = ids[next.first - 1] ?? null;
    this.atStart.set(view?.before == null);
    this.atEnd.set(view?.after == null);
    const current = this.visible();
    if (
      current.first !== next.first ||
      current.last !== next.last ||
      current.total !== next.total
    ) {
      this.visible.set(next);
      this.rangeChanged.emit(next);
    }
  }

  protected move(edge: JsyCarouselEdge, request = true) {
    const { track, sign, view } = this.read();
    const distance = view?.[edge];
    if (distance != null) track.scrollBy({ left: sign * distance, behavior: "instant" });
    else if (request && this.canMove(edge)) this.moreRequested.emit(edge);
    this.measure();
  }

  protected navigate(event: KeyboardEvent) {
    if (
      event.target !== event.currentTarget ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    const track = this.track().nativeElement;
    const rtl = track.matches(":dir(rtl)");
    switch (event.key) {
      case "Home":
      case "End":
        track.scrollTo({
          left: event.key === "Home" ? 0 : (rtl ? -1 : 1) * track.scrollWidth,
          behavior: "instant",
        });
        this.measure();
        break;
      case "ArrowLeft":
      case "ArrowRight":
        this.move((event.key === "ArrowRight") !== rtl ? "after" : "before", false);
        break;
      default:
        return;
    }
    event.preventDefault();
  }
}
