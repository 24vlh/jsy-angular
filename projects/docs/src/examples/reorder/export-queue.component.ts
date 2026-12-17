import {
  type JsyOrderProposal,
  type JsyOrderSnapshot,
  JsyReorder,
  type JsyReorderLabels,
} from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "export-queue",
  imports: [JsyReorder],
  templateUrl: "./export-queue.component.html",
})
export class ExportQueue {
  readonly order = signal<JsyOrderSnapshot>({
    revision: 1,
    orderedIds: ["Poster", "Trailer", "Subtitles", "Audio mix"],
  });
  readonly message = signal("Poster exports first.");
  readonly labels: JsyReorderLabels = {
    list: "Export priority",
    fixed: "Fixed",
    save: "Save priority",
    cancel: "Revert",
    item: (id) => id,
    move: (id, direction) => `Move ${id} ${direction}`,
    position: (id, n, total) => `${id} is now ${n} of ${total}`,
  };

  save({ revision, orderedIds }: JsyOrderProposal) {
    if (revision !== this.order().revision) return;
    this.order.set({ ...this.order(), revision: revision + 1, orderedIds });
    this.message.set(`Saved. ${orderedIds[0]} exports first.`);
  }

  reset() {
    // Start a fresh local draft using the last saved IDs.
    this.order.update((order) => ({ ...order, revision: order.revision + 1 }));
    this.message.set("Saved order restored.");
  }
}
