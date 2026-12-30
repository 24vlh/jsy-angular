import type { JsyEmbedFilm, JsyProgrammeEntry, JsyVideoSource } from "@24vlh/jsy-angular/media";
import { computed, Injectable, signal } from "@angular/core";

interface EveningFilm extends JsyProgrammeEntry {
  readonly own?: JsyVideoSource;
  readonly outside?: JsyEmbedFilm;
}

const chapters = (id: string, list: readonly (readonly [number, string])[]) =>
  list.map(([seconds, title]) => ({ seconds, title, href: `#${id}-${seconds}` }));

const peaks = { id: "peaks", title: "Two equal peaks", duration: 12 };
const bunny = { id: "bunny", title: "Big Buck Bunny", duration: 635 };

@Injectable()
export class FilmEveningService {
  readonly films: readonly EveningFilm[] = [
    {
      ...peaks,
      href: "#peaks",
      poster: "films/north-basin.png",
      chapters: chapters("peaks", [
        [0, "Low water"],
        [3, "First crest"],
        [9, "Second crest"],
      ]),
      own: {
        ...peaks,
        src: "films/north-basin.webm",
        poster: "films/north-basin.png",
        width: 960,
        height: 540,
        language: "en",
        cues: [
          { seconds: 0, text: "The water rises from its lowest point." },
          { seconds: 3, text: "[Chime] The morning tide reaches its crest." },
          { seconds: 9, text: "[Chime] The second crest matches the first." },
        ],
      },
    },
    {
      ...bunny,
      href: "#bunny",
      chapters: chapters("bunny", [
        [0, "The beginning"],
        [120, "After two minutes"],
        [300, "After five minutes"],
      ]),
      outside: { ...bunny, href: "https://www.youtube.com/watch?v=aqz-KE-bpKQ" },
    },
  ];
  readonly active = signal<string | null>("peaks");
  readonly film = computed(() => this.films.find((film) => film.id === this.active()));
  /** Keep this answer with the other consents of your site. */
  readonly allowed = signal(false);
}
