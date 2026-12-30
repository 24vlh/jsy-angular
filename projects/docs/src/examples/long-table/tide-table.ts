import { JsyLongTable, JsyRows } from "@24vlh/jsy-angular/data";
import { Component } from "@angular/core";

interface Tide {
  readonly id: string;
  readonly day: string;
  readonly high: string;
}

@Component({
  selector: "tide-table",
  imports: [JsyLongTable, JsyRows],
  template: `
    <jsy-long-table label="High water, ten years">
      <table class="jsy-table jsy-table--pinned">
        <thead><tr><th scope="col">Day</th><th scope="col">High water</th></tr></thead>
        <tbody>
          <tr *jsyRows="let tide of tides; id: idOf; text: textOf">
            <th scope="row">{{ tide.day }}</th><td class="jsy-table__number">{{ tide.high }} m</td>
          </tr>
        </tbody>
      </table>
    </jsy-long-table>
  `,
})
export class TideTable {
  private readonly words = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
  readonly idOf = (tide: Tide) => tide.id;
  readonly textOf = (tide: Tide) => tide.day;
  readonly tides: readonly Tide[] = Array.from({ length: 3653 }, (_, index) => {
    const day = new Date(Date.UTC(2027, 0, 1 + index));
    return {
      id: day.toISOString().slice(0, 10),
      day: this.words.format(day),
      high: (4.2 + 1.1 * Math.cos((index * 2 * Math.PI) / 14.77)).toFixed(2),
    };
  });
}
