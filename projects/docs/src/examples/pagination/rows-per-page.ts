import { JsyPagination } from "@24vlh/jsy-angular/data";
import { Component, computed, signal } from "@angular/core";

const buoys = Array.from({ length: 34 }, (_, index) => `Buoy ${index + 1}`);

@Component({
  selector: "rows-per-page",
  imports: [JsyPagination],
  template: `
    <div class="jsy-stack">
      <ul>
        @for (buoy of shown(); track buoy) { <li>{{ buoy }}</li> }
      </ul>
      <jsy-pagination [total]="total" [pageSizes]="[5, 10]" [(pageSize)]="size" [(page)]="page"/>
    </div>
  `,
})
export class RowsPerPage {
  readonly total = buoys.length;
  readonly page = signal(1);
  readonly size = signal(5);
  readonly shown = computed(() => {
    const start = (this.page() - 1) * this.size();
    return buoys.slice(start, start + this.size());
  });
}
