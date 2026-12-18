import core from "@24vlh/jsy-css/icons/core.json" with { type: "json" };
import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";
import { JsyIcon, type JsyIconData } from "../icon";
import {
  type JsyMoveRequest,
  type JsyOrderProposal,
  type JsyOrderSnapshot,
  moveTo,
  readOrder,
  sameIds,
} from "./order";

type Direction = "up" | "down";
export interface JsyReorderLabels {
  readonly list: string;
  readonly fixed: string;
  readonly save: string;
  readonly cancel: string;
  readonly item: (id: string) => string;
  readonly move: (id: string, direction: Direction) => string;
  readonly position: (id: string, position: number, total: number) => string;
}

interface Drag {
  pointer: number;
  handle: HTMLElement;
  id: string;
  target: string | null;
  base: ReturnType<typeof readOrder>;
}

/** Reordering edits a local draft. Only the host can replace the accepted order. */
@Component({
  selector: "jsy-reorder",
  imports: [JsyIcon, JsyButton],
  host: { class: "jsy-stack", "(keydown.escape)": "escape($event)", "(focusout)": "leave($event)" },
  template: `
    @if (mode() === "view") {
      <ng-content/>
    } @else {
      <ng-content select="[jsyReorderOptions]"/>
      <ol class="jsy-reorder" [attr.aria-label]="labels().list">
        @for (id of draft(); track id; let i = $index) {
          @let moves = neighbours().get(id);
          <li #row [class.jsy-reorder__moving]="drag()?.id === id"
            [class.jsy-reorder__before]="drag()?.target === id && i < origin()"
            [class.jsy-reorder__after]="drag()?.target === id && i > origin()">
            <span class="jsy-reorder__position" aria-hidden="true">{{ i + 1 }}</span>
            <strong class="jsy-reorder__label">{{ labels().item(id) }}</strong>
            @if (moves) {
              <div class="jsy-reorder__actions" (keydown)="key($event, id)">
                @if (dragHandles() && neighbours().size > 1) {
                  <span class="jsy-reorder__handle" aria-hidden="true"
                    (touchstart)="touch($event)" (pointerdown)="start($event, id)"
                    (pointermove)="preview($event)"
                    (pointerup)="finish($event)" (pointercancel)="stop($event)"
                    (lostpointercapture)="stop($event)">
                    <svg [jsyIcon]="dragHandleIcon" context="saas"></svg>
                  </span>
                }
                <button jsyButton type="button" class="jsy-button--icon" data-move="up"
                  [attr.aria-label]="labels().move(id, 'up')" [disabled]="moves.up === undefined"
                  (focus)="remember(id, i, 'up')" (click)="step(id, 'up')">
                  <svg [jsyIcon]="arrowUpIcon" context="saas"></svg>
                </button>
                <button jsyButton type="button" class="jsy-button--icon" data-move="down"
                  [attr.aria-label]="labels().move(id, 'down')" [disabled]="moves.down === undefined"
                  (focus)="remember(id, i, 'down')" (click)="step(id, 'down')">
                  <svg [jsyIcon]="arrowDownIcon" context="saas"></svg>
                </button>
              </div>
            } @else {
              <small>{{ labels().fixed }}</small>
            }
          </li>
        }
      </ol>
      <div class="jsy-cluster">
        <button jsyButton type="button" variant="primary" [disabled]="!changed() || !!drag()"
          (click)="propose()">{{ labels().save }}</button>
        <button #cancelButton jsyButton type="button" (click)="cancel()">{{ labels().cancel }}</button>
      </div>
      <small role="status" aria-atomic="true">{{ announcement() }}</small>
    }
  `,
})
export class JsyReorder {
  protected readonly arrowDownIcon: JsyIconData = core.arrowDown;
  protected readonly arrowUpIcon: JsyIconData = core.arrowUp;
  protected readonly dragHandleIcon: JsyIconData = core.dragHandle;
  readonly snapshot = input.required<JsyOrderSnapshot>();
  readonly mode = input.required<"view" | "arrange">();
  readonly labels = input.required<JsyReorderLabels>();
  readonly returnTarget = input.required<HTMLElement>();
  readonly dragHandles = input(false);
  readonly moveRequested = output<JsyMoveRequest>();
  readonly orderProposed = output<JsyOrderProposal>();
  readonly cancelRequested = output<void>();

  // Equivalent immutable inputs must not erase a draft on unrelated renders.
  private readonly base = computed(() => readOrder(this.snapshot()), {
    equal: (a, b) =>
      a.revision === b.revision &&
      sameIds(a.ids, b.ids) &&
      a.movable.size === b.movable.size &&
      [...a.movable].every((id) => b.movable.has(id)),
  });
  private readonly session = computed(() => ({ mode: this.mode(), base: this.base() }));
  protected readonly draft = linkedSignal(() => this.session().base.ids);
  protected readonly announcement = linkedSignal(() => {
    this.session();
    return "";
  });
  protected readonly changed = computed(() => !sameIds(this.draft(), this.base().ids));
  protected readonly neighbours = computed(() => {
    const { movable } = this.base();
    const ids = this.draft().filter((id) => movable.has(id));
    return new Map(ids.map((id, i) => [id, { up: ids[i - 1], down: ids[i + 1] }]));
  });
  protected readonly drag = signal<Drag | null>(null);
  protected readonly origin = computed(() => {
    const active = this.drag();
    return active ? this.draft().indexOf(active.id) : -1;
  });
  private readonly rows = viewChildren<ElementRef<HTMLLIElement>>("row");
  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>("cancelButton");
  private focused?: { id: string; index: number; direction: Direction };
  private readonly blur = () => this.stop();

  constructor() {
    let previous: "view" | "arrange" | undefined;
    afterRenderEffect(() => {
      const { mode } = this.session();
      this.dragHandles();
      untracked(() => this.stop());
      if (previous === "arrange" && mode === "view") {
        this.focused = undefined;
        this.returnTarget().focus();
      }
      if (previous === "view" && mode === "arrange") untracked(() => this.focusRow(0, "up"));
      previous = mode;
    });
    afterRenderEffect(() => {
      const rows = this.rows();
      const ids = this.draft();
      const { movable } = this.base();
      const focused = this.focused;
      if (!focused || this.mode() !== "arrange") return;
      const i = ids.indexOf(focused.id);
      const active = this.returnTarget().ownerDocument.activeElement;
      if (
        active &&
        active !== active.ownerDocument.body &&
        !active.matches(":disabled") &&
        !rows.some((row) => row.nativeElement.contains(active))
      )
        return;
      if (
        i >= 0 &&
        movable.has(focused.id) &&
        active &&
        rows[i]?.nativeElement.contains(active) &&
        !active.matches(":disabled")
      ) {
        focused.index = i;
        return;
      }
      this.focusRow(i < 0 ? focused.index : i, focused.direction);
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected remember(id: string, index: number, direction: Direction) {
    this.focused = { id, index, direction };
  }

  protected leave(event: FocusEvent) {
    if (event.relatedTarget) this.focused = undefined;
  }

  private focusRow(index: number, direction: Direction, preventScroll = false) {
    const rows = this.rows();
    const first = Math.min(index, rows.length - 1);
    for (let offset = 0; offset < rows.length; offset++) {
      const row = rows[(first + offset) % rows.length].nativeElement;
      const button =
        row.querySelector<HTMLButtonElement>(`[data-move="${direction}"]:enabled`) ??
        row.querySelector<HTMLButtonElement>("button:enabled");
      if (button) {
        button.focus({ preventScroll });
        return;
      }
    }
    this.cancelButton()?.nativeElement.focus();
  }

  protected step(id: string, direction: Direction) {
    const target = this.neighbours().get(id)?.[direction];
    if (target !== undefined && !this.drag()) this.move(id, target);
  }
  protected key(event: KeyboardEvent, id: string) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    this.step(id, event.key === "ArrowUp" ? "up" : "down");
  }

  private move(id: string, target: string) {
    const base = this.base();
    const next = moveTo(this.draft(), base.movable, id, target);
    if (!next || this.mode() !== "arrange") return;
    const index = next.orderedIds.indexOf(id);
    const direction = index < this.draft().indexOf(id) ? "up" : "down";
    this.remember(id, index, direction);
    this.draft.set(next.orderedIds);
    this.announcement.set(this.labels().position(id, index + 1, next.orderedIds.length));
    this.moveRequested.emit({ revision: base.revision, id, beforeId: next.beforeId });
  }

  // Keep the browser from treating the next tap after a fast drag as a scroll stop.
  protected touch(event: TouchEvent) {
    if (event.cancelable && event.touches.length === 1) event.preventDefault();
  }
  protected start(event: PointerEvent, id: string) {
    if (!event.isPrimary || event.button !== 0 || this.drag() || !this.dragHandles()) return;
    const handle = event.currentTarget as HTMLElement;
    event.preventDefault();
    this.focusRow(this.draft().indexOf(id), "up", true);
    handle.setPointerCapture(event.pointerId);
    handle.ownerDocument.defaultView?.addEventListener("blur", this.blur);
    this.drag.set({ id, handle, pointer: event.pointerId, target: null, base: this.base() });
  }
  protected preview(event: PointerEvent) {
    const active = this.drag();
    if (!active || active.pointer !== event.pointerId) return;
    const row = active.handle.ownerDocument
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest("li");
    const index = this.rows().findIndex((r) => r.nativeElement === row);
    const id = this.draft()[index];
    const target = id !== active.id && active.base.movable.has(id) ? id : null;
    if (target !== active.target) this.drag.set({ ...active, target });
  }
  protected finish(event: PointerEvent) {
    this.preview(event);
    const active = this.drag();
    if (!active || active.pointer !== event.pointerId) return;
    this.stop();
    if (active.target !== null && this.dragHandles() && active.base === this.base())
      this.move(active.id, active.target);
  }
  protected stop(event?: PointerEvent) {
    const active = this.drag();
    if (!active || (event && active.pointer !== event.pointerId)) return;
    this.drag.set(null);
    const { handle, pointer } = active;
    handle.ownerDocument.defaultView?.removeEventListener("blur", this.blur);
    if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
  }
  protected escape(event: Event) {
    if (this.mode() !== "arrange" || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    if (this.drag()) this.stop();
    else this.cancel();
  }
  protected cancel() {
    this.stop();
    this.cancelRequested.emit();
  }
  protected propose() {
    if (!this.drag() && this.changed())
      this.orderProposed.emit({ revision: this.base().revision, orderedIds: [...this.draft()] });
  }
}
