import { JsyButton, JsyPopover } from "@24vlh/jsy-angular";
import { type JsyPlace, JsySpot, JsySpots } from "@24vlh/jsy-angular/media";
import { Component, computed, signal } from "@angular/core";
import { screen } from "./station-screen";

interface Note {
  readonly id: number;
  readonly text: string;
  /** Null for a note about the whole screen. */
  readonly place: JsyPlace | null;
  readonly settled: boolean;
}

@Component({
  selector: "station-notes",
  imports: [JsyButton, JsyPopover, JsySpot, JsySpots],
  templateUrl: "./station-notes.component.html",
})
export class StationNotes {
  readonly screen = screen;
  readonly notes = signal<readonly Note[]>([
    {
      id: 1,
      text: "The chosen entry is easy to find now.",
      place: { x: 21, y: 33 },
      settled: true,
    },
    {
      id: 2,
      text: "Offer five minutes too. The outer pier needs it in a storm.",
      place: { x: 46.25, y: 51.6 },
      settled: false,
    },
    {
      id: 3,
      text: "Both buttons are in reach without scrolling. Keep them here.",
      place: { x: 26.25, y: 86, width: 34.5, height: 8.8 },
      settled: false,
    },
    {
      id: 4,
      text: "Say what Discard gives back.",
      place: { x: 26.25, y: 86, width: 34.5, height: 8.8 },
      settled: false,
    },
    {
      id: 5,
      text: "Show the name of the station in the title too.",
      place: null,
      settled: false,
    },
  ]);
  readonly placed = computed(() => this.notes().filter(({ place }) => place));
  readonly general = computed(() => this.notes().filter(({ place }) => !place));
  readonly open = computed(() => this.notes().filter(({ settled }) => !settled).length);
  /** The note that somebody reads now. Its area is marked. */
  readonly reading = signal<number | null>(null);
  readonly area = computed(() => {
    const place = this.notes().find(({ id }) => id === this.reading())?.place;
    return place?.width ? place : null;
  });

  name({ id, settled, place }: Note) {
    return `Note ${id}${place ? "" : " about the whole screen"}${settled ? ", settled" : ""}`;
  }

  read(id: number, open: boolean) {
    if (open) this.reading.set(id);
    else this.reading.update((current) => (current === id ? null : current));
  }

  settle(id: number) {
    this.notes.update((notes) =>
      notes.map((note) => (note.id === id ? { ...note, settled: !note.settled } : note)),
    );
  }
}
