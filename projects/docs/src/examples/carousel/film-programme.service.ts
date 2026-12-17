import type { JsyCarouselEdge } from "@24vlh/jsy-angular/media";
import { computed, DestroyRef, Injectable, inject, signal } from "@angular/core";

const films = [
  {
    id: "rushes",
    title: "Wind in the reeds",
    length: "06:20",
    genre: "Nature",
    sky: "#88c7bb",
    sun: "#fff2ad",
    hill: "#227377",
    shade: "#143e4d",
    x: 216,
    note: "Listen for the moment the reeds drown out the river. A single microphone follows the water from the hills to the estuary.",
  },
  {
    id: "summit",
    title: "First light",
    length: "08:40",
    genre: "Adventure",
    sky: "#ffc585",
    sun: "#fff1b2",
    hill: "#bb5a41",
    shade: "#482d4a",
    x: 222,
    note: "Two runners start on opposite sides of the ridge. Watch the line between shadow and sunlight as they race to the pass.",
  },
  {
    id: "signal",
    title: "The last signal",
    length: "12:05",
    genre: "Documentary",
    sky: "#83d1df",
    sun: "#ffe8a7",
    hill: "#227b92",
    shade: "#103456",
    x: 86,
    note: "On the last night of a mountain radio station, a listener walks the length of the valley to return a borrowed record.",
  },
  {
    id: "orbit",
    title: "Small hours",
    length: "04:15",
    genre: "Animation",
    sky: "#362d68",
    sun: "#ffcb98",
    hill: "#99557d",
    shade: "#191c41",
    x: 177,
    note: "A moon rolls downhill, picking up sleeping towns along the way. Each new light adds a note to the score.",
  },
  {
    id: "crossing",
    title: "The crossing",
    length: "09:30",
    genre: "Travel",
    sky: "#f39987",
    sun: "#fff5b9",
    hill: "#a14962",
    shade: "#382c50",
    x: 104,
    note: "The first ferry after winter carries a piano and three passengers. A travelling musician records a duet with the engine.",
  },
  {
    id: "forest",
    title: "Canopy",
    length: "07:10",
    genre: "Nature",
    sky: "#c5dba4",
    sun: "#fff9c9",
    hill: "#438876",
    shade: "#143e43",
    x: 252,
    note: "From the forest floor, a slow climb reveals the birds that live above the fog. Follow their shadows across the treetops.",
  },
  {
    id: "echo",
    title: "Stone echoes",
    length: "11:45",
    genre: "Music",
    sky: "#e5a078",
    sun: "#fff4d8",
    hill: "#a4563f",
    shade: "#432947",
    x: 170,
    note: "Three singers test the acoustics of a quarry. The last voice you hear is an echo off the cliff wall.",
  },
  {
    id: "dusk",
    title: "Afterglow",
    length: "05:50",
    genre: "Animation",
    sky: "#7891c6",
    sun: "#ffd295",
    hill: "#554986",
    shade: "#20294e",
    x: 73,
    note: "One paper kite stays aloft after sunset. See if you can spot the second kite in the reflection on the lake.",
  },
];

@Injectable()
export class FilmProgrammeService {
  private readonly start = signal(1);
  private readonly end = signal(6);
  readonly films = computed(() => films.slice(this.start(), this.end()));
  readonly earlier = computed(() => this.start() > 0);
  readonly later = computed(() => this.end() < films.length);
  readonly pending = signal<JsyCarouselEdge | null>(null);
  readonly current = signal(films[1]);

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  private timer?: ReturnType<typeof setTimeout>;

  open(id: string) {
    const index = films.findIndex((film) => film.id === id);
    if (index < 0) return;
    this.start.update((start) => Math.min(start, index));
    this.end.update((end) => Math.max(end, index + 1));
    this.current.set(films[index]);
  }

  load(edge: JsyCarouselEdge) {
    if (this.pending() || !(edge === "before" ? this.earlier() : this.later())) return;
    this.pending.set(edge);
    // Stand in for a page request. Keep the existing cards mounted while it runs.
    this.timer = setTimeout(() => {
      if (edge === "before") this.start.set(0);
      else this.end.set(films.length);
      this.pending.set(null);
    }, 1200);
  }
}
