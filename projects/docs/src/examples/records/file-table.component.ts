import { JsyResultWindow, JsySort, type JsySortState } from "@24vlh/jsy-angular/data";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "file-table",
  imports: [JsyResultWindow, JsySort],
  templateUrl: "./file-table.component.html",
})
export class FileTable {
  readonly sort = signal<JsySortState | null>({ field: "size", direction: "ascending" });
  readonly rows = computed(() => {
    const descending = this.sort()?.direction === "descending";
    return [
      { name: "Index", size: 5 },
      { name: "Cover", size: 84 },
    ].sort((a, b) => (descending ? b.size - a.size : a.size - b.size));
  });
}
