import { sidebarIcon } from "@24vlh/jsy-css/icons/core.js";
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  linkedSignal,
  model,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";
import { FocusPlace } from "../focus-place";
import { JsyIcon, type JsyIconData } from "../icon";
import { uniqueId } from "../ids";
import { injectLabels, type JsyListDetailsLabels } from "../labels";
import { secondPress } from "../second-press";
import { JSY_STORE, writeChange } from "../store";
import { type JsyListWidths, nextWidth, readWidth, widthWithin } from "./list-width";

/**
 * A list with the details of its chosen item, both in view. A person gives one of them more room or
 * hides the list. In a narrow space the details follow the list and there is nothing to divide.
 */
@Component({
  selector: "jsy-list-details",
  imports: [JsyButton, JsyIcon],
  host: { class: "jsy-stack jsy-stack--tight" },
  template: `
    @let hidden = listHidden();
    @let text = words();
    @let limits = widths();
    @if (hideable()) {
      <div class="jsy-cluster">
        <button #toggle jsyButton type="button" variant="quiet" [attr.aria-expanded]="!hidden"
          [attr.aria-controls]="listId()" (click)="listHidden.set(!hidden)">
          <svg [jsyIcon]="listIcon"></svg>{{ hidden ? text.show : text.hide }}
        </button>
      </div>
    }
    <div class="jsy-panel-layout" [class.jsy-panel-layout--split]="!hidden">
      @if (exact()) {
        <div class="jsy-panel-layout__share" [hidden]="hidden">
          <label [attr.for]="rangeId">{{ text.width }}</label>
          <input #range type="range" class="jsy-range" [id]="rangeId" [attr.aria-controls]="listId()"
            [min]="limits.min" [max]="limits.max" [value]="share()" [attr.aria-valuetext]="text.percent(share())"
            (input)="dragged.set(range.valueAsNumber)" (change)="choose(range.valueAsNumber)">
          <span data-share aria-hidden="true">{{ share() }}%</span>
          <button jsyButton type="button" variant="quiet" (click)="choose(null)">{{ text.usual }}</button>
        </div>
      }
      <div #panes [class.jsy-panel-layout__panes]="!hidden" [style.--jsy-list-width.%]="share()">
        <section #list class="jsy-panel-layout__list jsy-stack" [id]="listId()" [attr.aria-label]="listLabel()"
          [hidden]="hidden">
          <ng-content/>
        </section>
        <div #divider class="jsy-panel-layout__divider" role="separator" tabindex="0" aria-orientation="vertical"
          [hidden]="hidden || !ready()" [attr.aria-label]="text.width" [attr.aria-controls]="listId()"
          [attr.aria-valuemin]="limits.min" [attr.aria-valuemax]="limits.max" [attr.aria-valuenow]="share()"
          [attr.aria-valuetext]="text.percent(share())" (keydown)="key($event)" (pointerdown)="start($event)"
          (pointermove)="move($event)" (pointerup)="finish($event)" (lostpointercapture)="cancel()"></div>
        <section #detail class="jsy-stack" tabindex="-1" [class.jsy-panel-layout__detail]="!hidden"
          [id]="detailId()" [attr.aria-label]="detailLabel()">
          <ng-content select="[jsyDetail]"/>
        </section>
      </div>
    </div>
  `,
})
export class JsyListDetails {
  protected readonly listIcon: JsyIconData = sidebarIcon;
  protected readonly rangeId = uniqueId("share");
  readonly listLabel = input.required<string>();
  readonly detailLabel = input.required<string>();
  /** For a control outside that names the list or the details with aria-controls. */
  readonly listId = input(uniqueId("list"));
  readonly detailId = input(uniqueId("detail"));
  /** The smallest, the largest and the usual share of the list, in percent. */
  readonly widths = input<JsyListWidths>({ min: 28, max: 60, usual: 36 });
  /** The share of the list that a person chose. Null is the usual one. */
  readonly width = model<number | null>(null);
  /** Keep the chosen share under this name. Leave it out when the application keeps it. */
  readonly keepAs = input<string | null>(null);
  /** Show the share as a number with a slider. */
  readonly exact = input(false, { transform: booleanAttribute });
  /** Offer a button that hides the list. */
  readonly hideable = input(false, { transform: booleanAttribute });
  readonly listHidden = model(false);
  readonly labels = input<Partial<JsyListDetailsLabels>>({});
  protected readonly words = injectLabels(
    "listDetails",
    {
      width: "Width of the list",
      usual: "Usual width",
      hide: "Hide list",
      show: "Show list",
      percent: (share) => `${share} percent`,
    },
    this.labels,
  );

  private readonly store = inject(JSY_STORE);
  private readonly kept = linkedSignal(() => {
    const name = this.keepAs();
    return name ? readWidth(this.store.read(name)) : null;
  });
  /** The share while the line or the slider moves. */
  protected readonly dragged = signal<number | null>(null);
  protected readonly share = computed(() =>
    widthWithin(this.widths(), this.dragged() ?? this.width() ?? this.kept()),
  );
  // Nobody can move the line before the page works.
  protected readonly ready = signal(false);

  private readonly toggle = viewChild<unknown, ElementRef<HTMLElement>>("toggle", {
    read: ElementRef,
  });
  private readonly panes = viewChild.required<ElementRef<HTMLElement>>("panes");
  private readonly list = viewChild.required<ElementRef<HTMLElement>>("list");
  private readonly divider = viewChild.required<ElementRef<HTMLElement>>("divider");
  private readonly detail = viewChild.required<ElementRef<HTMLElement>>("detail");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private focus?: FocusPlace;
  private waiting?: () => void;
  private drag?: {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    readonly from: number;
    readonly room: number;
    moved: boolean;
  };

  constructor() {
    const destroy = inject(DestroyRef);
    destroy.onDestroy(() => this.waiting?.());
    afterNextRender(() => {
      this.focus = new FocusPlace(this.host);
      const panes = this.panes().nativeElement;
      const observer = new ResizeObserver(() => {
        // A drag in a window that changes has lost its measure.
        if (this.drag && this.drag.room !== panes.clientWidth) this.cancel();
        this.leadFocus();
      });
      observer.observe(panes);
      destroy.onDestroy(() => observer.disconnect());
      this.ready.set(true);
    });
    afterRenderEffect(() => {
      if (this.listHidden()) untracked(() => this.cancel());
      untracked(() => this.leadFocus());
    });
  }

  /** The list, the line or the slider went away with the focus on it. */
  private leadFocus() {
    const place = this.focus?.current;
    // Whatever stands in the details looks after itself, also another list with details.
    if (!place || place.checkVisibility() || this.detail().nativeElement.contains(place)) return;
    const { activeElement, body } = this.host.ownerDocument;
    this.focus?.leave();
    if (activeElement && activeElement !== body && activeElement !== place) return;
    const list = this.list().nativeElement;
    const next = this.listHidden()
      ? this.toggle()?.nativeElement
      : (list.querySelector<HTMLElement>(
          ":is(a, button)[aria-current]:not([aria-current='false'])",
        ) ?? list.querySelector<HTMLElement>("a, button"));
    (next ?? this.detail().nativeElement).focus();
  }

  protected choose(share: number | null) {
    const next = share === null ? null : widthWithin(this.widths(), share);
    this.dragged.set(null);
    this.width.set(next);
    this.kept.set(next);
    const name = this.keepAs();
    if (name) writeChange(this.store, name, next === null ? null : String(next));
  }

  private get back() {
    return this.divider().nativeElement.matches(":dir(rtl)");
  }

  protected key(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (this.drag) {
      if (event.key !== "Escape") return;
      // This Escape takes the drag back. A dialog around the list stays open.
      event.preventDefault();
      this.cancel();
      return;
    }
    const step = this.back ? -2 : 2;
    const { min, max } = this.widths();
    const shares = new Map<string, number | null>([
      ["Home", min],
      ["End", max],
      ["ArrowLeft", this.share() - step],
      ["ArrowRight", this.share() + step],
      ["Enter", null],
    ]);
    const share = shares.get(event.key);
    if (share === undefined) return;
    event.preventDefault();
    this.choose(share);
  }

  protected start(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || this.drag) return;
    // The words beside the line stay unmarked.
    event.preventDefault();
    const divider = this.divider().nativeElement;
    divider.focus({ preventScroll: true });
    divider.setPointerCapture(event.pointerId);
    this.drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      from: this.share(),
      room: this.panes().nativeElement.clientWidth,
      moved: false,
    };
  }

  protected move(event: PointerEvent) {
    const drag = this.drag;
    if (event.pointerId !== drag?.id) return;
    if (!event.buttons) {
      // The button came up where the page could not hear it. The place that was reached counts.
      if (drag.moved) this.finish(event);
      else this.cancel();
      return;
    }
    const way = (event.clientX - drag.x) * (this.back ? -1 : 1);
    if (Math.hypot(way, event.clientY - drag.y) > 3) drag.moved = true;
    if (drag.moved)
      this.dragged.set(widthWithin(this.widths(), drag.from + (way * 100) / drag.room));
  }

  /** One press goes to the next width, for somebody who cannot drag. A second one goes back. */
  protected finish(event: PointerEvent) {
    const drag = this.drag;
    if (event.pointerId !== drag?.id) return;
    this.letGo(drag.id);
    if (drag.moved) {
      this.choose(this.share());
      return;
    }
    this.choose(nextWidth(this.widths(), this.share()));
    // The line leaves the pointer with this, so the second press lands on what comes in its place.
    this.waiting = secondPress(event, this.divider().nativeElement, () => this.choose(null));
  }

  /** Also when the system takes the pointer away. */
  protected cancel() {
    const drag = this.drag;
    if (!drag) return;
    this.letGo(drag.id);
    this.dragged.set(null);
  }

  private letGo(pointer: number) {
    this.drag = undefined;
    const divider = this.divider().nativeElement;
    if (divider.hasPointerCapture(pointer)) divider.releasePointerCapture(pointer);
  }
}
