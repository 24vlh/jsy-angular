import {
  type JsyOrderProposal,
  type JsyOrderSnapshot,
  JsyReorder,
  type JsyReorderLabels,
} from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "show-schedule",
  imports: [JsyReorder],
  template: `
    <jsy-reorder mode="arrange" [snapshot]="order()"
      [returnTarget]="status" [labels]="labels" [dragHandles]="true"
      (orderProposed)="save($event)" (cancelRequested)="reset()"
      (moveRequested)="message.set('Unsaved changes')"/>
    <output #status tabindex="-1">{{message()}}</output>
  `,
})
export class ShowSchedule {
  readonly order = signal<JsyOrderSnapshot>({
    revision: 1,
    orderedIds: ["Headlines", "Weather", "Live interview", "Music"],
    movableIds: ["Headlines", "Weather", "Music"],
  });
  readonly message = signal("Live interview stays in slot 3.");
  readonly labels: JsyReorderLabels = {
    list: "Broadcast schedule",
    fixed: "Fixed",
    save: "Save schedule",
    cancel: "Revert",
    item: (id) => id,
    move: (id, direction) => `Move ${id} ${direction}`,
    position: (id, n, total) => `${id} is now ${n} of ${total}`,
  };

  save({ revision, orderedIds }: JsyOrderProposal) {
    if (revision !== this.order().revision) return;
    if (orderedIds[2] !== "Live interview") return;
    this.order.set({ ...this.order(), revision: revision + 1, orderedIds });
    this.message.set(`Saved. ${orderedIds[0]} is first.`);
  }

  reset() {
    // Start a fresh local draft using the last saved IDs.
    this.order.update((order) => ({ ...order, revision: order.revision + 1 }));
    this.message.set("Saved order restored.");
  }
}
