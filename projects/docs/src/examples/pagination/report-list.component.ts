import { JsyPagination } from "@24vlh/jsy-angular/data";
import { Component, computed, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute } from "@angular/router";

const months = ["October", "September", "August", "July", "June", "May"];
const reports = months.flatMap((month) => [`North basin, ${month}`, `Outer pier, ${month}`]);

@Component({
  selector: "report-list",
  imports: [JsyPagination],
  templateUrl: "./report-list.component.html",
})
export class ReportList {
  private readonly address = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  readonly total = reports.length;
  readonly size = 3;
  readonly last = Math.ceil(this.total / this.size);

  /** The address decides. Anything that is not a page of this list becomes the nearest one. */
  readonly page = computed(() => {
    const asked = Math.trunc(Number(this.address().get("page") ?? 1)) || 1;
    return Math.min(this.last, Math.max(1, asked));
  });
  readonly shown = computed(() => {
    const start = (this.page() - 1) * this.size;
    return reports.slice(start, start + this.size);
  });

  readonly link = (page: number) => `/pagination?page=${page}#reports`;
}
