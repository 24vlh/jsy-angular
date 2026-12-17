import { JsyButton } from "@24vlh/jsy-angular";
import {
  type JsyOrderProposal,
  type JsyOrderSnapshot,
  JsyReorder,
  type JsyReorderLabels,
} from "@24vlh/jsy-angular/operations";
import { Component, signal } from "@angular/core";

@Component({
  selector: "film-playlist",
  imports: [JsyButton, JsyReorder],
  template: `
    <div class="jsy-stack">
      <button #edit jsyButton type="button" variant="ink"
        style="justify-self:start" [hidden]="mode() === 'arrange'"
        (click)="mode.set('arrange')">Edit playlist</button>
      <jsy-reorder [mode]="mode()" [snapshot]="order()"
        [returnTarget]="edit" [labels]="labels" [dragHandles]="true"
        (orderProposed)="save($event)" (cancelRequested)="mode.set('view')">
        <ol>
          @for (id of order().orderedIds; track id) {
            <li>{{id}} @if ($first) {<small> · Fixed</small>}</li>
          }
        </ol>
      </jsy-reorder>
    </div>
  `,
})
export class FilmPlaylist {
  readonly mode = signal<"view" | "arrange">("view");
  readonly order = signal<JsyOrderSnapshot>({
    revision: 1,
    orderedIds: ["Opening titles", "Departure", "Night crossing"],
    movableIds: ["Departure", "Night crossing"],
  });
  readonly labels: JsyReorderLabels = {
    list: "Playlist",
    fixed: "Fixed",
    save: "Save playlist",
    cancel: "Cancel",
    item: (id) => id,
    move: (id, direction) => `Move ${id} ${direction}`,
    position: (id, n, total) => `${id} is track ${n} of ${total}`,
  };

  save({ revision, orderedIds }: JsyOrderProposal) {
    if (revision !== this.order().revision) return;
    if (orderedIds[0] !== "Opening titles") return;
    this.order.set({ ...this.order(), revision: revision + 1, orderedIds });
    this.mode.set("view");
  }
}
