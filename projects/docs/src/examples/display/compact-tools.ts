import { JsyButton, JsySurface } from "@24vlh/jsy-angular";
import { Component, signal } from "@angular/core";

@Component({
  selector: "compact-tools",
  imports: [JsyButton, JsySurface],
  template: `
    <div class="jsy-cluster" [jsySurface]="{density:'compact'}">
      <button jsyButton type="button" [disabled]="page() === 1" (click)="page.set(page()-1)">Previous</button>
      <output>Page {{page()}} of 3</output>
      <button jsyButton type="button" variant="primary" [disabled]="page() === 3" (click)="page.set(page()+1)">Next</button>
    </div>
  `,
})
export class CompactTools {
  readonly page = signal(1);
}
