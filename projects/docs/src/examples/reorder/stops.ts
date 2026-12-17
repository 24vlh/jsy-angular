import { JsyButton } from "@24vlh/jsy-angular";
import {
  type JsyOrderProposal,
  type JsyOrderSnapshot,
  JsyReorder,
  type JsyReorderLabels,
} from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "trip-stops",
  imports: [JsyButton, JsyReorder],
  template: `
    <div class="jsy-stack">
      <button #edit jsyButton type="button" variant="primary"
        style="justify-self:start" [hidden]="mode() === 'arrange'"
        (click)="mode.set('arrange')">Reorder stops</button>
      <jsy-reorder [mode]="mode()" [snapshot]="order()"
        [returnTarget]="edit" [labels]="labels"
        (orderProposed)="save($event)" (cancelRequested)="mode.set('view')">
        <ol>
          @for (id of order().orderedIds; track id) {
            <li>{{id}}</li>
          }
        </ol>
      </jsy-reorder>
    </div>
  `,
})
export class TripStops {
  readonly mode = signal<"view" | "arrange">("view");
  readonly order = signal<JsyOrderSnapshot>({
    revision: 1,
    orderedIds: ["North basin", "Old pier", "Ferry terminal"],
  });
  readonly labels: JsyReorderLabels = {
    list: "Stops",
    fixed: "Fixed",
    save: "Save route",
    cancel: "Cancel",
    item: (id) => id,
    move: (id, direction) => `Move ${id} ${direction}`,
    position: (id, n, total) => `${id} is stop ${n} of ${total}`,
  };

  save({ revision, orderedIds }: JsyOrderProposal) {
    if (revision !== this.order().revision) return;
    this.order.set({ revision: revision + 1, orderedIds });
    this.mode.set("view");
  }
}
