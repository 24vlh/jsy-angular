import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  Injector,
  inject,
  input,
  output,
  signal,
  viewChild,
} from "@angular/core";
import { JsyButton } from "../button";

/** Whole percentages of the available workspace width. */
export interface JsyWorkspaceBounds {
  readonly min: number;
  readonly max: number;
}

@Component({
  selector: "jsy-workspace",
  imports: [JsyButton],
  template: `
    <div class="jsy-workspace jsy-stack" (focusout)="leaving($event)">
      <div class="jsy-cluster">
        <div class="jsy-workspace__sizing" [hidden]="collapsed()">
          <div class="jsy-cluster">
            <label class="jsy-field">
              <small>{{ widthLabel() }} · {{ size() }}%</small>
              <input #range class="jsy-range" type="range" [attr.aria-label]="widthLabel()"
                [min]="limits().min" [max]="limits().max" [value]="size()"
                [attr.aria-valuetext]="size() + '%'" [attr.aria-controls]="listId()"
                (input)="change(range.valueAsNumber)">
            </label>
            <button type="button" jsyButton variant="quiet" (click)="reset()">{{ resetLabel() }}</button>
          </div>
        </div>
        <button #toggle type="button" jsyButton [attr.aria-expanded]="!collapsed()"
          [attr.aria-controls]="listId()" (click)="collapseRequested.emit(!collapsed())">
          <ng-content select="[jsyWorkspaceToggleIcon]"/>
          {{ collapsed() ? showLabel() : hideLabel() }}
        </button>
      </div>
      <div #panes [class.jsy-workspace__panes]="!collapsed()" [style.--jsy-workspace-list.%]="listWidth()">
        <section class="jsy-workspace__list" [id]="listId()" [attr.aria-label]="listLabel()" [hidden]="collapsed()">
          <ng-content select="[jsyWorkspaceList]"/>
        </section>
        <div #divider class="jsy-workspace__divider" [hidden]="collapsed()" role="separator" tabindex="0"
          aria-orientation="vertical" [attr.aria-label]="widthLabel()" [attr.aria-controls]="listId()"
          [attr.aria-valuemin]="limits().min" [attr.aria-valuemax]="limits().max"
          [attr.aria-valuenow]="size()" [attr.aria-valuetext]="size() + '%'"
          (keydown)="key($event)" (dblclick)="reset()" (pointerdown)="start($event)"
          (pointermove)="move($event)" (pointerup)="finish($event)"
          (lostpointercapture)="cancel($event)" (pointercancel)="cancel($event)"></div>
        <section [class.jsy-workspace__detail]="!collapsed()" [attr.aria-label]="detailLabel()">
          <ng-content select="[jsyWorkspaceDetail]"/>
        </section>
      </div>
    </div>
  `,
})
export class JsyWorkspace {
  /** Stable and unique for the active workspace. Change it when replacing the list. */
  readonly listId = input.required<string>();
  readonly listLabel = input.required<string>();
  readonly detailLabel = input.required<string>();
  readonly widthLabel = input.required<string>();
  readonly resetLabel = input.required<string>();
  readonly hideLabel = input.required<string>();
  readonly showLabel = input.required<string>();
  readonly bounds = input.required<JsyWorkspaceBounds>();
  readonly preferredSize = input.required<number>();
  readonly collapsed = input(false);
  readonly focusFallback = input.required<HTMLElement>();
  readonly sizeChanged = output<number>();
  readonly resetRequested = output<void>();
  readonly collapseRequested = output<boolean>();

  protected readonly limits = computed(() => {
    const { min, max } = this.bounds();
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 99 || min > max)
      throw new RangeError(
        "Workspace bounds require whole percentages from 1 to 99 in ascending order.",
      );
    return { min, max };
  });
  private readonly injector = inject(Injector);
  private readonly range = viewChild.required<ElementRef<HTMLInputElement>>("range");
  private pendingSize?: number;
  private readonly panes = viewChild.required<ElementRef<HTMLElement>>("panes");
  private readonly divider = viewChild.required<ElementRef<HTMLElement>>("divider");
  private readonly toggle = viewChild.required<ElementRef<HTMLButtonElement>>("toggle");
  private readonly preview = signal<number | null>(null);
  private drag?: {
    divider: HTMLElement;
    id: number;
    x: number;
    start: number;
    width: number;
    direction: number;
  };
  readonly size = computed(() => this.clamp(this.preview() ?? this.preferredSize()));
  protected readonly listWidth = computed(() => (this.collapsed() ? null : this.size()));

  constructor() {
    // Replacing a list or its constraints retires any uncommitted drag.
    afterRenderEffect(() => {
      this.listId();
      this.preferredSize();
      this.limits();
      this.collapsed();
      this.cancel();
    });
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(() => {
        if (this.drag && !this.validDrag()) this.cancel();
      });
      observer.observe(this.panes().nativeElement);
      observer.observe(this.divider().nativeElement);
      destroy.onDestroy(() => {
        observer.disconnect();
        this.cancel();
      });
    });
  }

  private clamp(value: number) {
    const { min, max } = this.limits();
    return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : min;
  }

  protected leaving(event: FocusEvent) {
    const from = event.target as HTMLElement;
    if (!event.relatedTarget && from.isConnected && !from.getClientRects().length) {
      (this.collapsed() ? this.toggle().nativeElement : this.focusFallback()).focus();
    }
  }

  protected change(value: number) {
    const next = this.clamp(value);
    if (this.collapsed() || next === (this.pendingSize ?? this.size())) return;
    // Several keyboard events can arrive before the host renders its response.
    // Accumulate just this burst, then honour the accepted width, even on rejection.
    if (this.pendingSize === undefined) {
      afterNextRender(
        () => {
          this.pendingSize = undefined;
          this.range().nativeElement.value = String(this.size());
        },
        { injector: this.injector },
      );
    }
    this.pendingSize = next;
    this.sizeChanged.emit(next);
  }

  protected reset() {
    this.cancel();
    this.resetRequested.emit();
  }

  private direction() {
    return this.divider().nativeElement.matches(":dir(rtl)") ? -1 : 1;
  }

  protected key(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (this.drag) {
      if (event.key === "Escape") {
        event.preventDefault();
        this.cancel();
      }
      return;
    }
    const step = this.direction() * 2;
    const current = this.pendingSize ?? this.size();
    const { min, max } = this.limits();
    switch (event.key) {
      case "Home":
        this.change(min);
        break;
      case "End":
        this.change(max);
        break;
      case "ArrowLeft":
        this.change(current - step);
        break;
      case "ArrowRight":
        this.change(current + step);
        break;
      case "Enter":
        this.reset();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  protected start(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || this.drag || this.collapsed()) return;
    const width = this.panes().nativeElement.getBoundingClientRect().width;
    if (!width) return;
    event.preventDefault();
    const divider = this.divider().nativeElement;
    divider.focus({ preventScroll: true });
    divider.setPointerCapture(event.pointerId);
    this.drag = {
      divider,
      id: event.pointerId,
      x: event.clientX,
      start: this.size(),
      width,
      direction: this.direction(),
    };
  }

  private validDrag() {
    return (
      this.drag &&
      !this.collapsed() &&
      this.divider().nativeElement.getClientRects().length > 0 &&
      this.drag.direction === this.direction() &&
      this.drag.width === this.panes().nativeElement.getBoundingClientRect().width
    );
  }

  protected move(event: PointerEvent) {
    const drag = this.drag;
    if (!drag || drag.id !== event.pointerId) return;
    if (!this.validDrag()) return this.cancel();
    this.preview.set(
      this.clamp(drag.start + (drag.direction * (event.clientX - drag.x) * 100) / drag.width),
    );
  }

  protected finish(event: PointerEvent) {
    if (this.drag?.id !== event.pointerId) return;
    this.move(event);
    const value = this.preview();
    this.cancel();
    if (value !== null) this.change(value);
  }

  protected cancel(event?: PointerEvent) {
    const drag = this.drag;
    if (!drag || (event && drag.id !== event.pointerId)) return;
    this.drag = undefined;
    this.preview.set(null);
    if (drag.divider.hasPointerCapture(drag.id)) drag.divider.releasePointerCapture(drag.id);
  }
}
