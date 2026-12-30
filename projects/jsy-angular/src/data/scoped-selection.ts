import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  Injector,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChildren,
} from "@angular/core";
import { counted } from "../amounts";
import { JsyButton } from "../button";
import { injectDrawNow } from "../draw-now";
import { uniqueId } from "../ids";
import { injectLabels, type JsySelectionLabels } from "../labels";
import { JsySelection } from "../selection";
import { injectShiftPress } from "../shift-press";

export interface JsySelectionItem {
  readonly id: string;
  readonly label: string;
  readonly detail?: string;
  /** Why this record cannot be chosen. It can still be opened. */
  readonly disabledReason?: string;
}

/**
 * A list where people tick records and open one of them. Ticks stay when a filter hides a record.
 * One Tab stop: arrows move, Space ticks, Shift ticks a range.
 */
@Component({
  selector: "jsy-scoped-selection",
  imports: [JsyButton],
  host: { class: "jsy-stack" },
  template: `
    <div>
      <ul class="jsy-collection" role="grid" [attr.aria-label]="label()" (keydown)="navigate($event)">
        @for (item of items(); track item.id; let i = $index) {
          <li class="jsy-collection__row" role="row">
            <label class="jsy-collection__mark" role="gridcell">
              <input #mark type="checkbox" class="jsy-checkbox" [attr.aria-label]="item.detail ? item.label + ', ' + item.detail : item.label"
                [checked]="selection().has(item.id)" [disabled]="!!item.disabledReason"
                [tabIndex]="stop(item.id, 'mark') ? 0 : -1" (focus)="remember(item.id, i, 'mark')"
                (click)="tick($event, item, mark)">
            </label>
            <span role="gridcell">
              <button #inspect type="button" class="jsy-collection__item" [attr.aria-controls]="inspectorId()"
                [attr.aria-current]="item.id === activeId() ? 'true' : null"
                [tabIndex]="stop(item.id, 'open') ? 0 : -1" (focus)="remember(item.id, i, 'open')"
                (click)="open(item.id)">
                {{ item.label }}
                @if (item.detail) { <small>{{ item.detail }}</small> }
                @if (item.disabledReason) { <small>{{ item.disabledReason }}</small> }
              </button>
            </span>
          </li>
        }
      </ul>
      @if (!items().length) { <p>{{ words().empty }}</p> }
    </div>
    <div class="jsy-cluster">
      <button #all jsyButton type="button" [softDisabled]="selection().shown(eligible()) === 'all' || !eligible().length"
        (click)="tickShown()">{{ words().selectShown }}</button>
      @if (hiddenIds().length) {
        <button jsyButton type="button" variant="quiet" (click)="clearHidden()">{{ words().clearHidden }}</button>
      }
      <ng-content select="[jsySelectionActions]"/>
      <span role="status">{{ words().summary(counts()) }}</span>
    </div>
    <div [id]="inspectorId()"><ng-content select="[jsyInspector]"/></div>
  `,
})
export class JsyScopedSelection {
  readonly label = input.required<string>();
  /** The records that a filter or page shows now, in this order. */
  readonly items = input.required<readonly JsySelectionItem[]>();
  readonly selection = input(JsySelection.none);
  readonly activeId = input<string | null>(null);
  readonly inspectorId = input(uniqueId("inspector"));
  /** Where focus goes when the list becomes empty under it. */
  readonly returnTarget = input<HTMLElement | null>(null);
  readonly labels = input<Partial<JsySelectionLabels>>({});
  /** Use [(selection)] and [(activeId)] when every request is fine. */
  readonly selectionChange = output<JsySelection>();
  readonly activeIdChange = output<string>();

  protected readonly words = injectLabels(
    "selection",
    {
      selectShown: "Select all shown",
      clearHidden: "Clear those not shown",
      empty: "Nothing to show",
      summary: ({ checked, hidden }) =>
        `${counted(checked)} selected${hidden ? `, ${counted(hidden)} not shown` : ""}`,
    },
    this.labels,
  );
  private readonly ids = computed(() => this.items().map((item) => item.id));
  protected readonly eligible = computed(() =>
    this.items()
      .filter((item) => !item.disabledReason)
      .map((item) => item.id),
  );
  readonly hiddenIds = computed(() => this.selection().hidden(this.ids()));
  protected readonly counts = computed(() => ({
    checked: this.selection().count(this.ids().length),
    hidden: this.hiddenIds().length,
  }));

  private readonly marks = viewChildren<ElementRef<HTMLInputElement>>("mark");
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>("inspect");
  private readonly current = signal<{ id: string; index: number; part: "mark" | "open" } | null>(
    null,
  );
  /** The arrows stand at a record whose box is off, and return to the boxes with the next one. */
  private passing = false;
  private readonly tabStop = computed(() => {
    const items = this.items();
    const current = this.current();
    const item =
      items.find(({ id }) => id === current?.id) ??
      items.find(({ id }) => id === this.activeId()) ??
      items[0];
    const part = current?.part ?? "mark";
    return { id: item?.id, part: item?.disabledReason ? "open" : part };
  });
  private readonly injector = inject(Injector);
  private readonly drawNow = injectDrawNow();
  private readonly withShift = injectShiftPress();
  private anchor: string | null = null;

  constructor() {
    afterRenderEffect(() => {
      const items = this.items();
      const buttons = this.buttons();
      const target = this.current();
      if (!target || items.some((item) => item.id === target.id)) return;
      // The row that had focus is gone. Stay at the same place in the list.
      this.current.set(null);
      const list = this.returnTarget() ?? buttons[0]?.nativeElement;
      const doc = list?.ownerDocument;
      if (!doc || doc.activeElement !== doc.body) return;
      const next = buttons[Math.min(target.index, buttons.length - 1)]?.nativeElement;
      (next ?? this.returnTarget())?.focus();
    });
  }

  /** Return to the row that is open. */
  focusRecord(id?: string | null) {
    untracked(() => {
      const wanted = id === undefined ? this.activeId() : id;
      const index = this.ids().indexOf(wanted ?? "");
      (this.buttons()[index]?.nativeElement ?? this.returnTarget())?.focus();
    });
  }

  protected stop(id: string, part: "mark" | "open") {
    const stop = this.tabStop();
    return stop.id === id && stop.part === part;
  }

  protected remember(id: string, index: number, part: "mark" | "open") {
    this.current.set({ id, index, part });
    this.passing = false;
  }

  protected tick(event: MouseEvent, item: JsySelectionItem, field: HTMLInputElement) {
    const range = this.withShift(event);
    this.drawNow();
    const selection = this.selection();
    const next =
      range && this.anchor
        ? selection.range(this.eligible(), this.anchor, item.id)
        : selection.toggle(item.id);
    this.anchor = item.id;
    this.selectionChange.emit(next);
    // The browser has changed the box already. Show what the host accepted.
    afterNextRender(
      {
        write: () => {
          field.checked = this.selection().has(item.id);
        },
      },
      { injector: this.injector },
    );
  }

  protected open(id: string) {
    if (id !== this.activeId()) this.activeIdChange.emit(id);
  }

  protected tickShown() {
    this.drawNow();
    this.selectionChange.emit(this.selection().set(this.eligible(), true));
  }

  protected clearHidden() {
    this.drawNow();
    this.selectionChange.emit(this.selection().set(this.hiddenIds(), false));
  }

  protected navigate(event: KeyboardEvent) {
    // The way back leads to this record, also when the page is not drawn yet.
    if (event.key === "Tab") return this.drawNow();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const marks = this.marks().map((ref) => ref.nativeElement);
    const buttons = this.buttons().map((ref) => ref.nativeElement);
    const target = event.target as HTMLElement;
    const inMarks = marks.includes(target as HTMLInputElement);
    const index = inMarks
      ? marks.indexOf(target as HTMLInputElement)
      : buttons.indexOf(target as HTMLButtonElement);
    if (index < 0) return;
    const rtl = target.matches(":dir(rtl)");
    const last = buttons.length - 1;
    let row = index;
    let part = inMarks || this.passing;
    if (event.key === "ArrowDown") row = Math.min(last, index + 1);
    else if (event.key === "ArrowUp") row = Math.max(0, index - 1);
    else if (event.key === "Home") row = 0;
    else if (event.key === "End") row = last;
    else if (event.key === (rtl ? "ArrowRight" : "ArrowLeft")) part = true;
    else if (event.key === (rtl ? "ArrowLeft" : "ArrowRight")) part = false;
    else return;
    event.preventDefault();
    const box = part && !marks[row].disabled;
    (box ? marks[row] : buttons[row]).focus();
    this.passing = part && !box;
  }
}
