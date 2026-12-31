import { Component, computed, input, linkedSignal, output, signal } from "@angular/core";
import { JsyButton } from "../button";
import { JsyPagination } from "../data/pagination";
import { injectDrawNow } from "../draw-now";
import type { JsyTrendLabels } from "../labels";
import type { JsyTrendSnapshot, TrendRow } from "./trend-state";

const PAGE = 100;

/** Every reading in words. Apart from the chart, so that a moving pointer never touches its rows. */
@Component({
  selector: "jsy-trend-table",
  imports: [JsyButton, JsyPagination],
  host: { class: "jsy-stack" },
  template: `
    @let source = snapshot();
    @let unit = source.unit ? " (" + source.unit + ")" : "";
    <div class="jsy-table-scroll">
      <table class="jsy-table jsy-table--stacked jsy-table--actions" [attr.aria-label]="source.title"
        [attr.aria-rowcount]="rows().length + 1">
        <thead>
          <tr>
            <th scope="col">{{ words().time }}</th>
            <th scope="col" class="jsy-table__number">{{ source.primary }}{{ unit }}</th>
            @if (source.comparison) {
              <th scope="col" class="jsy-table__number">{{ source.comparison }}{{ unit }}</th>
            }
          </tr>
        </thead>
        <tbody (keydown)="move($event)">
          @for (row of shown(); track row.id) {
            <tr [attr.aria-rowindex]="row.index + 2" [attr.aria-current]="row.id === currentId() || null">
              <th scope="row">
                <button jsyButton type="button" variant="quiet" [attr.aria-pressed]="row.id === currentId()"
                  [tabIndex]="row.id === stop() ? 0 : -1" (focus)="focused.set(row.id)"
                  (click)="chosenId.emit(row.id)">{{ row.label }}</button>
              </th>
              <td class="jsy-table__number">
                <span class="jsy-table__label" aria-hidden="true">{{ source.primary }}{{ unit }}</span>
                <bdi>{{ row.value === null ? words().missing : format()(row.value) }}</bdi>
              </td>
              @if (source.comparison) {
                <td class="jsy-table__number">
                  <span class="jsy-table__label" aria-hidden="true">{{ source.comparison }}{{ unit }}</span>
                  <bdi>{{ row.comparison === null ? words().missing : format()(row.comparison) }}</bdi>
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <jsy-pagination [total]="rows().length" [pageSize]="size" [(page)]="page"/>
  `,
})
export class JsyTrendTable {
  readonly snapshot = input.required<JsyTrendSnapshot>();
  readonly rows = input.required<readonly TrendRow[]>();
  readonly currentId = input.required<string | null>();
  /** False while the chart follows the newest reading. The page then stays where the reader is. */
  readonly chosen = input.required<boolean>();
  readonly words = input.required<JsyTrendLabels>();
  readonly format = input.required<(value: number) => string>();
  readonly chosenId = output<string>();

  protected readonly size = PAGE;
  protected readonly focused = signal<string | null>(null);
  protected readonly page = linkedSignal<
    { id: string | null; chosen: boolean; rows: readonly TrendRow[] },
    number
  >({
    source: () => ({ id: this.currentId(), chosen: this.chosen(), rows: this.rows() }),
    computation: ({ id, chosen, rows }, previous) => {
      const last = Math.max(1, Math.ceil(rows.length / PAGE));
      if (previous && (previous.source.id === id || !chosen)) {
        const atEnd = previous.value * PAGE >= previous.source.rows.length;
        return atEnd && !chosen ? last : Math.min(last, previous.value);
      }
      return (
        Math.floor(
          Math.max(
            0,
            rows.findIndex((row) => row.id === id),
          ) / PAGE,
        ) + 1
      );
    },
  });
  protected readonly shown = computed(() =>
    this.rows().slice((this.page() - 1) * PAGE, this.page() * PAGE),
  );
  protected readonly stop = computed(() => {
    const ids = this.shown().map((row) => row.id);
    return [this.focused(), this.currentId()].find((id) => id && ids.includes(id)) ?? ids[0];
  });

  private readonly drawNow = injectDrawNow();

  protected move(event: KeyboardEvent) {
    // The way back leads to this row, also when the page is not drawn yet.
    if (event.key === "Tab") return this.drawNow();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const row = (event.target as HTMLElement).closest("tr");
    const body = row?.parentElement;
    const next = {
      ArrowDown: row?.nextElementSibling,
      ArrowUp: row?.previousElementSibling,
      Home: body?.firstElementChild,
      End: body?.lastElementChild,
    }[event.key];
    if (!next) return;
    event.preventDefault();
    next.querySelector("button")?.focus();
  }
}
