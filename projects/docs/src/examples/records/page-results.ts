import { type JsyResultSnapshot, JsyResultWindow } from "@24vlh/jsy-angular/operations";
import { Component, computed, signal } from "@angular/core";
@Component({
  selector: "page-results",
  imports: [JsyResultWindow],
  template: `
    <jsy-result-window regionLabel="Album" navigationLabel="Album pages"
      previousLabel="Previous" nextLabel="Next" retryLabel="Retry" cancelLabel="Cancel"
      [pageLabel]="pageLabel" [snapshot]="view()" [state]="{kind:'ready'}" (pageRequested)="page.set($event)">
      <table class="jsy-table">
        <caption>Photographs</caption>
        <thead><tr><th scope="col">Number</th><th scope="col">Title</th></tr></thead>
        <tbody>
          @for (title of titles(); track $index) {
            <tr><th scope="row">{{ (page() - 1) * 2 + $index + 1 }}</th><td>{{ title }}</td></tr>
          }
        </tbody>
      </table>
    </jsy-result-window>
  `,
})
export class PageResults {
  readonly page = signal(1);
  readonly titles = computed(() => (this.page() === 1 ? ["Dawn", "Harbour"] : ["Cliffs", "Dusk"]));
  readonly pageLabel = (n: number) => `Page ${n}`;
  readonly view = computed<JsyResultSnapshot>(() => ({
    page: this.page(),
    pages: [1, 2],
    previous: this.page() === 1 ? null : 1,
    next: this.page() === 1 ? 2 : null,
    total: 4,
    sort: null,
    summary: this.page() === 1 ? "1–2 of 4" : "3–4 of 4",
  }));
}
