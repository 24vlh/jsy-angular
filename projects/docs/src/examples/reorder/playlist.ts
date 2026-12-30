import { JsyReorder, JsyReorderItem } from "@24vlh/jsy-angular/data";
import { Component, computed, signal } from "@angular/core";

const SCENES = [
  { id: "titles", name: "Opening titles", minutes: 2 },
  { id: "departure", name: "Departure", minutes: 14 },
  { id: "crossing", name: "Night crossing", minutes: 21 },
  { id: "arrival", name: "Arrival", minutes: 9 },
];
const scene = (id: string) => SCENES.find((item) => item.id === id);

@Component({
  selector: "film-playlist",
  host: { class: "jsy-stack" },
  imports: [JsyReorder, JsyReorderItem],
  template: `
    <jsy-reorder label="Playlist" [fixed]="['titles']" [itemLabel]="name" [(order)]="order">
      <ng-template jsyReorderItem let-id>
        <strong>{{ name(id) }}</strong><br>
        <small>{{ minutes(id) }} min</small>
      </ng-template>
    </jsy-reorder>
    <p>Night crossing starts after {{ before() }} minutes.</p>
  `,
})
export class FilmPlaylist {
  readonly order = signal<readonly string[]>(SCENES.map((item) => item.id));
  readonly name = (id: string) => scene(id)?.name ?? id;
  readonly minutes = (id: string) => scene(id)?.minutes ?? 0;
  readonly before = computed(() => {
    const order = this.order();
    const earlier = order.slice(0, order.indexOf("crossing"));
    return earlier.reduce((sum, id) => sum + this.minutes(id), 0);
  });
}
