import {
  afterNextRender,
  booleanAttribute,
  Component,
  computed,
  contentChildren,
  Directive,
  type ElementRef,
  Injector,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import { injectDrawNow } from "../draw-now";
import { injectLabels, type JsyBulkLabels } from "../labels";
import { JsySelection } from "../selection";
import { injectShiftPress } from "../shift-press";
import { BULK_WORDS } from "./bulk-words";
import { WholeTable } from "./long-rows";

/** The box at the start of a row. The whole cell is its target. */
@Component({
  selector: "td[jsySelectRow]",
  host: { class: "jsy-selection__cell", "(mousedown)": "hold($event)" },
  template: `
    <label (click)="reach($event)"><input #box type="checkbox" class="jsy-checkbox" [attr.aria-label]="table.words().row(label())"
      [checked]="table.selection().has(id())" [disabled]="disabled()"
      (click)="table.tick($event, id(), box)" (keydown)="table.move($event, id())"></label>
  `,
})
export class JsySelectRow {
  /** The ID of the record in this row. */
  readonly id = input("", { alias: "jsySelectRow" });
  /** What the box selects, such as the name in the row. */
  readonly label = input.required<string>();
  /** The record cannot be chosen. Say why in the row. */
  readonly disabled = input(false, { transform: booleanAttribute });
  protected readonly table: JsySelectionTable = inject(JsySelectionTable);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>("box");

  focus() {
    untracked(() => this.box().nativeElement.focus());
  }

  // A press with Shift would mark the words between two rows.
  protected hold(event: MouseEvent) {
    if (!event.shiftKey) return;
    event.preventDefault();
    this.focus();
  }

  // Firefox passes a press on a label to its box only without Shift.
  protected reach(event: MouseEvent) {
    const box = this.box().nativeElement;
    if (!event.shiftKey || event.target === box) return;
    event.preventDefault();
    if (!this.disabled()) this.table.tick(event, this.id(), box);
  }
}

/** The box in the head. It stands for every row that is shown and is half ticked for some of them. */
@Component({
  selector: "th[jsySelectShown]",
  host: { scope: "col", class: "jsy-selection__cell" },
  template: `
    <label><input #box type="checkbox" class="jsy-checkbox" [attr.aria-label]="table.words().shown"
      [checked]="table.shown() === 'all'" [indeterminate]="table.shown() === 'some'"
      [disabled]="!table.ids().length" (click)="table.tickShown(box)"></label>
  `,
})
export class JsySelectShown {
  protected readonly table: JsySelectionTable = inject(JsySelectionTable);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>("box");

  focus() {
    untracked(() => this.box().nativeElement.focus());
  }
}

/**
 * Tick rows of your own table. The choice belongs to the records, so it stays when the order,
 * the page or the filter changes. Use [(jsySelection)] when every request is fine.
 */
@Directive({ selector: "table[jsySelection]", exportAs: "jsySelection" })
export class JsySelectionTable {
  readonly selection = input(JsySelection.none, { alias: "jsySelection" });
  readonly labels = input<Partial<JsyBulkLabels>>({});
  readonly selectionChange = output<JsySelection>({ alias: "jsySelectionChange" });

  /** @internal */
  readonly words = injectLabels("bulk", BULK_WORDS, this.labels);
  private readonly rows = contentChildren(JsySelectRow, { descendants: true });
  // The page may ask for the IDs while a new row still waits for its own.
  private readonly eligible = computed(() =>
    this.rows().filter((row) => row.id() !== "" && !row.disabled()),
  );
  private readonly whole = inject(WholeTable, { optional: true });
  /** The records that can be ticked, in this order. In a long table also those that are not drawn. */
  readonly ids = computed(() => this.whole?.choices() ?? this.eligible().map((row) => row.id()));
  readonly shown = computed(() => this.selection().shown(this.ids()));
  private readonly injector = inject(Injector);
  private readonly drawNow = injectDrawNow();
  private readonly withShift = injectShiftPress();
  private anchor: string | null = null;

  /** @internal */
  tick(event: MouseEvent, id: string, box: HTMLInputElement) {
    const range = this.withShift(event);
    this.drawNow();
    const selection = this.selection();
    // Shift takes everything between the last tick and this one, by mouse and by space bar.
    const next =
      range && this.anchor !== null
        ? selection.range(this.ids(), this.anchor, id)
        : selection.toggle(id);
    this.anchor = id;
    this.selectionChange.emit(next);
    this.settle(box, () => (this.selection().has(id) ? "all" : "none"));
  }

  /** @internal */
  tickShown(box: HTMLInputElement) {
    this.drawNow();
    const { selection, shown, ids } = this;
    this.anchor = null;
    this.selectionChange.emit(selection().set(ids(), shown() !== "all"));
    this.settle(box, shown);
  }

  // The browser has changed the box already. Show what the host accepted.
  private settle(box: HTMLInputElement, state: () => "none" | "some" | "all") {
    afterNextRender(
      {
        write: () => {
          box.checked = state() === "all";
          box.indeterminate = state() === "some";
        },
      },
      { injector: this.injector },
    );
  }

  /** @internal Up and Down lead from box to box, past everything else in the rows. */
  move(event: KeyboardEvent, id: string) {
    const { key, altKey, ctrlKey, metaKey } = event;
    if (altKey || metaKey) return;
    const ids = this.ids();
    const step = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
    const edge = key === "Home" ? 0 : key === "End" ? ids.length - 1 : -1;
    // A long table has too many boxes for the arrows alone.
    const next = ctrlKey ? (this.whole ? ids[edge] : undefined) : ids[ids.indexOf(id) + step];
    if (ctrlKey ? next === undefined : !step) return;
    event.preventDefault();
    if (next === undefined) return;
    const focus = () =>
      this.eligible()
        .find((row) => row.id() === next)
        ?.focus();
    if (this.whole) this.whole.bring(next, focus);
    else focus();
  }
}
