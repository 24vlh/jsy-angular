import { JsyButton } from "@24vlh/jsy-angular";
import { JsyReorder } from "@24vlh/jsy-angular/data";
import { Component, signal } from "@angular/core";

@Component({
  selector: "trip-stops",
  imports: [JsyButton, JsyReorder],
  template: `
    <div class="jsy-stack">
      <div [hidden]="mode() === 'arrange'">
        <button jsyButton type="button" variant="primary"
          (click)="mode.set('arrange')">Reorder stops</button>
      </div>
      <jsy-reorder label="Stops" review [mode]="mode()" [labels]="{ save: 'Save route' }"
        [order]="order()" (orderChange)="save($event)" (cancelRequested)="mode.set('view')">
        <ol>
          @for (id of order(); track id) {
            <li>{{id}}</li>
          }
        </ol>
      </jsy-reorder>
    </div>
  `,
})
export class TripStops {
  readonly mode = signal<"view" | "arrange">("view");
  readonly order = signal<readonly string[]>(["North basin", "Old pier", "Ferry terminal"]);

  save(order: readonly string[]) {
    this.order.set(order);
    this.mode.set("view");
  }
}
