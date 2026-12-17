import { type JsyResultSnapshot, JsyResultWindow, JsySort } from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";
@Component({
  selector: "file-table",
  imports: [JsyResultWindow, JsySort],
  templateUrl: "./file-table.component.html",
})
export class FileTable {
  readonly descending = signal(false);
  readonly rows = computed(() =>
    [
      { name: "Index", size: 5 },
      { name: "Cover", size: 84 },
    ].sort((a, b) => (this.descending() ? b.size - a.size : a.size - b.size)),
  );
  readonly view = computed<JsyResultSnapshot>(() => ({
    summary: "2 files",
    total: 2,
    sort: { field: "size", direction: this.descending() ? "descending" : "ascending" },
    page: 1,
    pages: [1],
    previous: null,
    next: null,
  }));
  readonly pageLabel = (n: number) => `Page ${n}`;
  reverse() {
    this.descending.update((value) => !value);
  }
}
