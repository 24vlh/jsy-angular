import { JsyPagination } from "@24vlh/jsy-angular/data";
import { Component, signal } from "@angular/core";

@Component({
  selector: "newer-older",
  imports: [JsyPagination],
  template: `
    <jsy-pagination [total]="75" [(page)]="page" [labels]="{ previous: 'Newer', next: 'Older' }"/>
  `,
})
export class NewerOlder {
  readonly page = signal(1);
}
