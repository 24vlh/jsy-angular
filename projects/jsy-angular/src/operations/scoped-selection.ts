import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  output,
  viewChildren,
} from "@angular/core";
import { JsyButton } from "../button";

export interface JsySelectionItem {
  readonly id: string;
  readonly label: string;
  readonly detail?: string;
  readonly selectLabel: string;
  readonly inspectLabel: string;
  /** A record can remain inspectable even when it cannot be selected. */
  readonly disabled?: boolean;
}

export interface JsySelectionSnapshot {
  readonly revision: number;
  /** Visible rows in display order. */
  readonly items: readonly JsySelectionItem[];
  /** Accepted selection, including records outside the current filter. */
  readonly checkedIds: readonly string[];
  readonly activeId: string | null;
}

export interface JsySelectionCounts {
  readonly visible: number;
  readonly checked: number;
  readonly hidden: number;
  readonly visibleChecked: number;
}

export interface JsyRecordRequest {
  readonly revision: number;
  readonly id: string;
}

export interface JsySelectionRequest {
  readonly revision: number;
  readonly ids: readonly string[];
}

@Component({
  selector: "jsy-scoped-selection",
  imports: [JsyButton],
  host: { class: "jsy-stack", "(focusout)": "leave($event)" },
  template: `
    <div>
      <ul class="jsy-collection" [attr.aria-label]="listLabel()">
        @for (item of snapshot().items; track item.id; let i = $index) {
          <li class="jsy-collection__row">
            <label class="jsy-collection__mark">
              <input #mark type="checkbox" class="jsy-checkbox" [attr.aria-label]="item.selectLabel"
                [checked]="checked().has(item.id)" [disabled]="!!item.disabled"
                (focus)="remember(item.id, i, true)" (change)="toggle(item, mark)">
            </label>
            <button #inspect jsyButton type="button" class="jsy-collection__item" variant="quiet"
              [attr.aria-label]="item.inspectLabel" [attr.aria-controls]="inspectorId()"
              [attr.aria-current]="item.id === snapshot().activeId ? 'true' : null"
              (focus)="remember(item.id, i, false)" (click)="inspectRecord(item.id)">
              {{ item.label }}
              @if (item.detail) { <small>{{ item.detail }}</small> }
            </button>
          </li>
        }
      </ul>
      @if (!snapshot().items.length) { <p>{{ emptyLabel() }}</p> }
    </div>
    <div class="jsy-cluster">
      <button jsyButton type="button" [attr.aria-disabled]="!canSelect()"
        (click)="selectVisible()">{{ selectVisibleLabel() }}</button>
      <button jsyButton type="button" variant="quiet" [attr.aria-disabled]="!hiddenIds().length"
        (click)="clearHidden()">{{ clearHiddenLabel() }}</button>
      <ng-content select="[jsySelectionActions]"/>
    </div>
    <span role="status">{{ summary()(counts()) }}</span>
    <div [id]="inspectorId()"><ng-content select="[jsyInspector]"/></div>
  `,
})
export class JsyScopedSelection {
  readonly snapshot = input.required<JsySelectionSnapshot>();
  readonly listLabel = input.required<string>();
  readonly inspectorId = input.required<string>();
  readonly selectVisibleLabel = input.required<string>();
  readonly clearHiddenLabel = input.required<string>();
  readonly emptyLabel = input.required<string>();
  readonly summary = input.required<(counts: JsySelectionCounts) => string>();
  readonly returnTarget = input.required<HTMLElement>();
  readonly toggleRequested = output<JsyRecordRequest>();
  readonly inspectRequested = output<JsyRecordRequest>();
  readonly selectVisibleRequested = output<JsySelectionRequest>();
  readonly clearHiddenRequested = output<JsySelectionRequest>();

  protected readonly checked = computed(() => new Set(this.snapshot().checkedIds));
  private readonly eligible = computed(() =>
    this.snapshot()
      .items.filter((item) => !item.disabled)
      .map((item) => item.id),
  );
  protected readonly canSelect = computed(() =>
    this.eligible().some((id) => !this.checked().has(id)),
  );
  readonly hiddenIds = computed(() => {
    const visible = new Set(this.snapshot().items.map((item) => item.id));
    return [...this.checked()].filter((id) => !visible.has(id));
  });
  readonly counts = computed<JsySelectionCounts>(() => {
    const checked = this.checked().size;
    const hidden = this.hiddenIds().length;
    return {
      visible: this.snapshot().items.length,
      checked,
      hidden,
      visibleChecked: checked - hidden,
    };
  });

  private readonly marks = viewChildren<ElementRef<HTMLInputElement>>("mark");
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>("inspect");
  private focused?: { id: string; index: number; mark: boolean };

  constructor() {
    afterRenderEffect(() => {
      const items = this.snapshot().items;
      const marks = this.marks();
      const buttons = this.buttons();
      const fallback = this.returnTarget();
      const target = this.focused;
      if (!target) return;
      const index = items.findIndex((item) => item.id === target.id);
      if (index >= 0) target.index = index;
      // A reordered node may already hold focus. Never steal it from another task.
      const doc = fallback.ownerDocument;
      if (doc.activeElement !== doc.body) return;
      const next = index >= 0 ? index : Math.min(target.index, items.length - 1);
      const mark = marks[next]?.nativeElement;
      const inspect = buttons[next]?.nativeElement;
      (target.mark && mark && !mark.disabled ? mark : (inspect ?? fallback)).focus();
    });
  }

  protected remember(id: string, index: number, mark: boolean) {
    this.focused = { id, index, mark };
  }

  protected leave(event: FocusEvent) {
    if (event.relatedTarget) {
      this.focused = undefined;
      return;
    }
    // A render can detach a focused node and restore focus in the same turn.
    // Once that turn ends, an unclaimed blur belongs to the user.
    const previous = this.focused;
    queueMicrotask(() => {
      if (this.focused === previous) this.focused = undefined;
    });
  }

  /** Return to the inspected row, or to the host's fallback when it is hidden. */
  focusRecord(id = this.snapshot().activeId) {
    const index = this.snapshot().items.findIndex((item) => item.id === id);
    (this.buttons()[index]?.nativeElement ?? this.returnTarget()).focus();
  }

  protected toggle(item: JsySelectionItem, field: HTMLInputElement) {
    // Native activation has already toggled the box. Only a new snapshot accepts it.
    field.checked = this.checked().has(item.id);
    if (!item.disabled)
      this.toggleRequested.emit({ revision: this.snapshot().revision, id: item.id });
  }

  protected inspectRecord(id: string) {
    this.inspectRequested.emit({ revision: this.snapshot().revision, id });
  }

  protected selectVisible() {
    if (this.canSelect())
      this.selectVisibleRequested.emit({
        revision: this.snapshot().revision,
        ids: this.eligible(),
      });
  }

  protected clearHidden() {
    if (this.hiddenIds().length)
      this.clearHiddenRequested.emit({ revision: this.snapshot().revision, ids: this.hiddenIds() });
  }
}
