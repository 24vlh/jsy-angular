import { JsyPagination } from "@24vlh/jsy-angular/data";
import { Component, signal } from "@angular/core";

@Component({
  selector: "archive-pages",
  imports: [JsyPagination],
  template: `
    <div class="jsy-stack">
      <p>Page {{ page() }} of the archive</p>
      <jsy-pagination [total]="200" [(page)]="page"/>
    </div>
  `,
})
export class ArchivePages {
  readonly page = signal(1);
}
