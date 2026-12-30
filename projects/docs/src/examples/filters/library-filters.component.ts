import { JsyFilterBar, type JsyFilters, readFilters, writeFilters } from "@24vlh/jsy-angular/find";
import { Component, computed, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { GROUPS, HarbourLibrary } from "./library-filters.service";

@Component({
  selector: "library-filters",
  imports: [JsyFilterBar],
  templateUrl: "./library-filters.component.html",
})
export class LibraryFilters {
  private readonly router = inject(Router);
  private readonly library = inject(HarbourLibrary);
  private readonly moved = toSignal(inject(ActivatedRoute).queryParamMap);
  /** The address is the only place that keeps the filters. */
  private readonly address = computed(() => {
    this.moved();
    return this.router.url.split("#")[0].split("?")[1] ?? "";
  });
  readonly filters = computed(() => readFilters(this.address(), GROUPS));
  readonly order = computed(() => new URLSearchParams(this.address()).get("order") ?? "");
  readonly shown = computed(() => this.library.find(this.filters(), this.order()));
  readonly labels = {
    results: (total: number) => (total === 1 ? "1 entry" : `${total} entries`),
    show: (total: number) => (total === 1 ? "Show 1 entry" : `Show ${total} entries`),
  };

  filter(filters: JsyFilters) {
    this.go(writeFilters(this.address(), GROUPS, filters));
  }

  sort(order: string) {
    const params = new URLSearchParams(this.address());
    if (order) params.set("order", order);
    else params.delete("order");
    this.go(params);
  }

  private go(params: URLSearchParams) {
    const [path] = this.router.url.split(/[?#]/);
    const search = params.toString();
    // The list changes in place, so the page does not scroll.
    void this.router.navigateByUrl(search ? `${path}?${search}` : path, {
      replaceUrl: true,
      scroll: "manual",
    });
  }
}
