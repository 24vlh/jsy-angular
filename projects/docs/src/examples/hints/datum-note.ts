import { JsyButton, JsyPopover } from "@24vlh/jsy-angular";
import { Component } from "@angular/core";

@Component({
  selector: "datum-note",
  imports: [JsyButton, JsyPopover],
  template: `
    <p>High water at 06:40, 3.8 m above chart datum.</p>
    <button jsyButton type="button" variant="quiet" [jsyPopover]="note">What is chart datum?</button>
    <ng-template #note>
      <h3>Chart datum</h3>
      <p>The level that heights on a chart start from. It lies near the lowest tide.</p>
    </ng-template>
  `,
})
export class DatumNote {}
