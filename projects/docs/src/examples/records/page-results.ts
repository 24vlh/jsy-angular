import { JsyResultWindow } from "@24vlh/jsy-angular/data";
import { Component, computed, signal } from "@angular/core";

@Component({
  selector: "page-results",
  imports: [JsyResultWindow],
  template: `
    <jsy-result-window label="Album" [total]="4" [pageSize]="2" [(page)]="page">
      <table class="jsy-table">
        <caption>Photographs</caption>
        <thead><tr><th scope="col" class="jsy-table__number">Number</th><th scope="col">Title</th></tr></thead>
        <tbody>
          @for (title of titles(); track title) {
            <tr><th scope="row" class="jsy-table__number">{{ (page() - 1) * 2 + $index + 1 }}</th><td>{{ title }}</td></tr>
          }
        </tbody>
      </table>
    </jsy-result-window>
  `,
})
export class PageResults {
  readonly page = signal(1);
  readonly titles = computed(() => (this.page() === 1 ? ["Dawn", "Harbour"] : ["Cliffs", "Dusk"]));
}
