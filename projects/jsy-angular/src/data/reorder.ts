import { arrowDownIcon, arrowUpIcon, dragHandleIcon } from "@24vlh/jsy-css/icons/core.js";
import { NgTemplateOutlet } from "@angular/common";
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
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { injectDrawNow } from "../draw-now";
import { JsyIcon, type JsyIconData } from "../icon";
import { injectLabels, type JsyReorderLabels } from "../labels";
import { scroller } from "../scroller";
import { edgeSpeed, type JsyMove, moveTo, readOrder, sameIds } from "./order";

type Direction = "up" | "down";
type Place = Direction | "first" | "last";
interface Drag {
  readonly pointer: number;
  readonly handle: HTMLElement;
  readonly id: string;
  readonly target: string | null;
}

const KEYS: Readonly<Record<string, Place>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  Home: "first",
  End: "last",
};

export interface JsyReorderItemContext {
  /** The ID of the entry. */
  readonly $implicit: string;
  readonly index: number;
}

/** What a row shows. Without it a row shows the name of the entry. */
@Directive({ selector: "ng-template[jsyReorderItem]" })
export class JsyReorderItem {
  /** @internal */
  readonly template = inject<TemplateRef<JsyReorderItemContext>>(TemplateRef);

  static ngTemplateContextGuard(
    _: JsyReorderItem,
    context: unknown,
  ): context is JsyReorderItemContext {
    return true;
  }
}

/** An order that people change with a handle, with buttons or with the keyboard. */
@Component({
  selector: "jsy-reorder",
  imports: [JsyIcon, JsyButton, NgTemplateOutlet],
  host: { class: "jsy-stack", "(keydown.escape)": "escape($event)", "(focusout)": "leave($event)" },
  template: `
    @if (mode() === "view") {
      <ng-content/>
    } @else {
      <ng-content select="[jsyReorderOptions]"/>
      <ol class="jsy-reorder" [attr.aria-label]="label()">
        @for (id of draft(); track id; let i = $index) {
          @let moves = neighbours().get(id);
          @let name = itemLabel()(id);
          <li #row [class.jsy-reorder__moving]="drag()?.id === id"
            [class.jsy-reorder__before]="drag()?.target === id && i < origin()"
            [class.jsy-reorder__after]="drag()?.target === id && i > origin()">
            <span class="jsy-reorder__position" aria-hidden="true">{{ i + 1 }}</span>
            <div class="jsy-reorder__label">
              @if (item(); as item) {
                <ng-container [ngTemplateOutlet]="item.template"
                  [ngTemplateOutletContext]="{ $implicit: id, index: i }"/>
              } @else {
                <strong>{{ name }}</strong>
              }
            </div>
            @if (moves) {
              <div class="jsy-reorder__actions" (keydown)="key($event, id)">
                @if (dragHandles() && neighbours().size > 1) {
                  <span class="jsy-reorder__handle" aria-hidden="true"
                    (touchstart)="touch($event)" (pointerdown)="start($event, id)">
                    <svg [jsyIcon]="dragHandleIcon"></svg>
                  </span>
                }
                <button jsyButton type="button" class="jsy-button--icon" data-move="up"
                  [attr.aria-label]="words().move(name, 'up')" [disabled]="moves.up === undefined"
                  (focus)="remember(id, i, 'up')" (click)="step(id, 'up')">
                  <svg [jsyIcon]="arrowUpIcon"></svg>
                </button>
                <button jsyButton type="button" class="jsy-button--icon" data-move="down"
                  [attr.aria-label]="words().move(name, 'down')" [disabled]="moves.down === undefined"
                  (focus)="remember(id, i, 'down')" (click)="step(id, 'down')">
                  <svg [jsyIcon]="arrowDownIcon"></svg>
                </button>
              </div>
            } @else {
              <small>{{ words().fixed }}</small>
            }
          </li>
        }
      </ol>
      @if (review()) {
        <div class="jsy-cluster">
          <button jsyButton type="button" variant="primary" [disabled]="!changed() || !!drag()"
            (click)="save()">{{ words().save }}</button>
          <button #cancelButton jsyButton type="button" (click)="cancel()">{{ words().cancel }}</button>
        </div>
      }
      <span class="jsy-sr-only" role="status" aria-atomic="true">{{ announcement() }}</span>
    }
  `,
})
export class JsyReorder {
  protected readonly arrowDownIcon: JsyIconData = arrowDownIcon;
  protected readonly arrowUpIcon: JsyIconData = arrowUpIcon;
  protected readonly dragHandleIcon: JsyIconData = dragHandleIcon;
  /** Names the list for a screen reader. */
  readonly label = input.required<string>();
  /** The IDs of the entries, one time each. */
  readonly order = input.required<readonly string[]>();
  /** Entries that keep their place while others move past them. */
  readonly fixed = input<readonly string[]>([]);
  /** The visible name of an entry. */
  readonly itemLabel = input<(id: string) => string>((id) => id);
  /** Collect the moves behind a Save button. Without it every move counts at once. */
  readonly review = input(false, { transform: booleanAttribute });
  /** "view" shows the content between the tags instead of the rows. */
  readonly mode = input<"view" | "arrange">("arrange");
  readonly dragHandles = input(true, { transform: booleanAttribute });
  /** Where the focus goes in "view". Normally that is the control that had it before. */
  readonly returnTarget = input<HTMLElement | null>(null);
  readonly labels = input<Partial<JsyReorderLabels>>({});
  /** Asks for a new order. Use [(order)] when every order is fine. */
  readonly orderChange = output<readonly string[]>();
  /** One move, also inside a review that is not saved yet. */
  readonly moved = output<JsyMove>();
  readonly cancelRequested = output<void>();

  protected readonly words = injectLabels(
    "reorder",
    {
      fixed: "Stays here",
      save: "Save the order",
      cancel: "Cancel",
      move: (item, direction) => `Move ${item} ${direction}`,
      position: (item, position, total) => `${item}, ${position} of ${total}`,
    },
    this.labels,
  );
  protected readonly item = contentChild(JsyReorderItem);
  // An equal list must not erase a draft when the host only draws again.
  private readonly base = computed(() => readOrder(this.order(), this.fixed()), {
    equal: (a, b) =>
      sameIds(a.ids, b.ids) &&
      a.movable.size === b.movable.size &&
      [...a.movable].every((id) => b.movable.has(id)),
  });
  private readonly session = computed(() => ({ mode: this.mode(), base: this.base() }));
  protected readonly draft = linkedSignal(() => this.session().base.ids);
  protected readonly changed = computed(() => !sameIds(this.draft(), this.base().ids));
  private readonly sequence = computed(() => {
    const { movable } = this.base();
    return this.draft().filter((id) => movable.has(id));
  });
  protected readonly neighbours = computed(() => {
    const ids = this.sequence();
    return new Map(ids.map((id, i) => [id, { up: ids[i - 1], down: ids[i + 1] }]));
  });
  private readonly last = signal<string | null>(null);
  protected readonly announcement = computed(() => {
    const id = this.last();
    const ids = this.draft();
    const index = id === null ? -1 : ids.indexOf(id);
    if (id === null || index < 0) return "";
    return this.words().position(this.itemLabel()(id), index + 1, ids.length);
  });
  protected readonly drag = signal<Drag | null>(null);
  protected readonly origin = computed(() => {
    const active = this.drag();
    return active ? this.draft().indexOf(active.id) : -1;
  });
  private readonly rows = viewChildren<ElementRef<HTMLLIElement>>("row");
  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>("cancelButton");
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly drawNow = injectDrawNow();
  private focused?: { id: string; index: number; direction: Direction };
  private opener: HTMLElement | null = null;
  private listeners?: AbortController;
  private pointer = { x: 0, y: 0 };
  private frame = 0;

  constructor() {
    const page = this.host.ownerDocument;
    const watch = new AbortController();
    // A button that gets "hidden" for this mode loses the focus at once. Only the event names it.
    let left: HTMLElement | null = null;
    afterNextRender(() => {
      const { signal } = watch;
      page.addEventListener("focusout", ({ target }) => (left = target as HTMLElement), { signal });
      page.addEventListener("focusin", () => (left = null), { signal });
    });
    let last: "view" | "arrange" | undefined;
    effect(() => {
      const mode = this.mode();
      // Before the page is drawn, because afterwards the focus is in the list.
      if (last === "view" && mode === "arrange") {
        const { activeElement, body } = page;
        this.opener = activeElement === body ? left : (activeElement as HTMLElement | null);
      }
      last = mode;
    });
    let previous: "view" | "arrange" | undefined;
    afterRenderEffect(() => {
      const { mode } = this.session();
      this.dragHandles();
      untracked(() => {
        this.stop();
        if (previous === "arrange" && mode === "view") {
          this.focused = undefined;
          this.last.set(null);
          (this.returnTarget() ?? this.opener)?.focus();
        }
        if (previous === "view" && mode === "arrange") {
          this.focusRow(0, "up");
        }
      });
      previous = mode;
    });
    afterRenderEffect(() => {
      const rows = this.rows();
      const ids = this.draft();
      const { movable } = this.base();
      const focused = this.focused;
      if (!focused || this.mode() !== "arrange") return;
      const active = document.activeElement;
      const row = rows.find((item) => item.nativeElement.contains(active));
      const usable = !!active && active !== document.body && !active.matches(":disabled");
      // Someone went on to another control. A late reply must not take the focus back.
      if (usable && !row) return;
      const index = ids.indexOf(focused.id);
      if (usable && index >= 0 && movable.has(focused.id) && rows[index] === row) {
        focused.index = index;
        return;
      }
      this.focusRow(index < 0 ? focused.index : index, focused.direction);
    });
    inject(DestroyRef).onDestroy(() => {
      watch.abort();
      this.stop();
    });
  }

  protected remember(id: string, index: number, direction: Direction) {
    this.focused = { id, index, direction };
  }

  protected leave(event: FocusEvent) {
    if (event.relatedTarget) {
      this.focused = undefined;
      return;
    }
    // A row that moves or goes away also loses the focus. Only a click beside the list ends it.
    const origin = event.target as HTMLElement;
    queueMicrotask(() => {
      if (origin.isConnected && !origin.matches(":disabled") && !this.host.matches(":focus-within"))
        this.focused = undefined;
    });
  }

  private focusRow(index: number, direction: Direction, preventScroll = false) {
    const rows = this.rows();
    const first = Math.min(index, rows.length - 1);
    for (let offset = 0; offset < rows.length; offset++) {
      const row = rows[(first + offset) % rows.length].nativeElement;
      const button =
        row.querySelector<HTMLButtonElement>(`[data-move="${direction}"]:enabled`) ??
        row.querySelector<HTMLButtonElement>("[data-move]:enabled");
      if (button) {
        button.focus({ preventScroll });
        return;
      }
    }
    this.cancelButton()?.nativeElement.focus();
  }

  protected step(id: string, place: Place) {
    this.drawNow();
    const ids = this.sequence();
    const target =
      place === "first"
        ? ids[0]
        : place === "last"
          ? ids[ids.length - 1]
          : this.neighbours().get(id)?.[place];
    if (target !== undefined && !this.drag()) this.move(id, target);
  }

  protected key(event: KeyboardEvent, id: string) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const place = KEYS[event.key];
    if (!place) return;
    event.preventDefault();
    this.step(id, place);
  }

  private move(id: string, target: string) {
    const next = moveTo(this.draft(), this.base().movable, id, target);
    if (!next || this.mode() !== "arrange") return;
    const index = next.order.indexOf(id);
    this.remember(id, index, index < this.draft().indexOf(id) ? "up" : "down");
    this.last.set(id);
    if (this.review()) this.draft.set(next.order);
    else this.orderChange.emit(next.order);
    this.moved.emit({ id, beforeId: next.beforeId });
  }

  // Keep the browser from treating the next tap after a fast drag as a scroll stop.
  protected touch(event: TouchEvent) {
    if (event.cancelable && event.touches.length === 1) event.preventDefault();
  }

  protected start(event: PointerEvent, id: string) {
    if (!event.isPrimary || event.button !== 0 || this.drag()) return;
    const handle = event.currentTarget as HTMLElement;
    event.preventDefault();
    this.focusRow(this.draft().indexOf(id), "up", true);
    handle.setPointerCapture(event.pointerId);
    this.drag.set({ id, handle, pointer: event.pointerId, target: null });
    // Listeners in the template would check every row again for each pixel.
    this.listeners = new AbortController();
    const { signal } = this.listeners;
    // Without a button it came up where the page could not hear it. Nobody knows where it was meant.
    handle.addEventListener(
      "pointermove",
      (next) => (next.buttons ? this.follow(next) : this.stop(next)),
      { signal },
    );
    handle.addEventListener("pointerup", (next) => this.finish(next), { signal });
    for (const end of ["pointercancel", "lostpointercapture"] as const)
      handle.addEventListener(end, (next) => this.stop(next), { signal });
    window.addEventListener("blur", () => this.stop(), { signal });
  }

  private follow(event: PointerEvent) {
    if (this.drag()?.pointer !== event.pointerId) return;
    this.pointer = { x: event.clientX, y: event.clientY };
    this.aim();
    if (!this.frame) this.scroll();
  }

  private aim() {
    const active = this.drag();
    if (!active) return;
    const { x, y } = this.pointer;
    const under = document.elementFromPoint(x, y);
    const index = this.rows().findIndex((row) => row.nativeElement.contains(under));
    const id = this.draft()[index];
    const target = id !== active.id && this.base().movable.has(id) ? id : null;
    if (target !== active.target) this.drag.set({ ...active, target });
  }

  /** Runs once per frame while the pointer stays near an edge. */
  private scroll() {
    this.frame = 0;
    const active = this.drag();
    const area = active && scroller(active.handle);
    if (!area) return;
    const page = area === document.scrollingElement;
    const box = area.getBoundingClientRect();
    const speed = edgeSpeed(
      this.pointer.y,
      page ? 0 : Math.max(0, box.top),
      page ? window.innerHeight : Math.min(window.innerHeight, box.bottom),
    );
    const before = area.scrollTop;
    if (speed) area.scrollBy({ top: speed, behavior: "instant" });
    if (area.scrollTop === before) return;
    this.aim();
    this.frame = requestAnimationFrame(() => this.scroll());
  }

  private finish(event: PointerEvent) {
    this.follow(event);
    const active = this.drag();
    if (!active || active.pointer !== event.pointerId) return;
    this.stop();
    if (active.target !== null) this.move(active.id, active.target);
  }

  private stop(event?: PointerEvent) {
    const active = this.drag();
    if (!active || (event && active.pointer !== event.pointerId)) return;
    this.drag.set(null);
    this.listeners?.abort();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    const { handle, pointer } = active;
    if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
  }

  protected escape(event: Event) {
    if (this.mode() !== "arrange" || event.defaultPrevented) return;
    if (!this.drag() && !this.review()) return;
    event.preventDefault();
    event.stopPropagation();
    if (this.drag()) this.stop();
    else this.cancel();
  }

  protected cancel() {
    this.stop();
    this.last.set(null);
    this.draft.set(this.base().ids);
    this.cancelRequested.emit();
  }

  protected save() {
    if (!this.drag() && this.changed()) this.orderChange.emit([...this.draft()]);
  }
}
